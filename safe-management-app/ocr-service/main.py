"""
FastAPI service for PDF OCR extraction using Nanonets-OCR2-3B with Transformers
"""
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
import tempfile
import os
from pathlib import Path
import logging
import io
from PIL import Image
from transformers import AutoTokenizer, AutoProcessor, AutoModelForImageTextToText
import json
import fitz  # PyMuPDF

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize FastAPI app
app = FastAPI(
    title="PDF OCR Service",
    description="Extract structured data from PDF invoices using Nanonets-OCR2-3B",
    version="2.0.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure based on your needs
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global model variables (loaded once at startup)
MODEL_PATH = "nanonets/Nanonets-OCR2-1.5B-exp"
model = None
tokenizer = None
processor = None

def load_model():
    """Load the Nanonets-OCR2-3B model"""
    global model, tokenizer, processor
    try:
        logger.info(f"Loading model from {MODEL_PATH}...")
        
        import torch
        
        # Check CUDA availability
        cuda_available = torch.cuda.is_available()
        if cuda_available:
            logger.info(f"CUDA is available! GPU: {torch.cuda.get_device_name(0)}")
            logger.info(f"CUDA memory: {torch.cuda.get_device_properties(0).total_memory / 1024**3:.2f} GB")
        else:
            logger.warning("CUDA is not available, using CPU")
        
        # Load model with appropriate device mapping
        logger.info("Loading model...")
        
        if cuda_available:
            # GPU available - use automatic device mapping
            model = AutoModelForImageTextToText.from_pretrained(
                MODEL_PATH,
                torch_dtype=torch.float16,
                device_map="auto",
                max_memory={0: "10GiB", "cpu": "20GiB"},
                offload_folder="offload",
                offload_state_dict=True,
                low_cpu_mem_usage=True
            )
        else:
            # CPU only - simple loading
            model = AutoModelForImageTextToText.from_pretrained(
                MODEL_PATH,
                torch_dtype=torch.float32,
                low_cpu_mem_usage=True
            )
            model = model.to('cpu')
        
        model.eval()
        
        tokenizer = AutoTokenizer.from_pretrained(MODEL_PATH)
        processor = AutoProcessor.from_pretrained(MODEL_PATH)
        
        # Log device mapping
        if hasattr(model, 'hf_device_map'):
            logger.info(f"Model device map: {model.hf_device_map}")
        else:
            logger.info("Model loaded on CPU")
        
        logger.info("Model loaded successfully")
    except Exception as e:
        logger.error(f"Failed to load model: {str(e)}")
        raise

# Load model at startup
@app.on_event("startup")
async def startup_event():
    """Load model on startup"""
    try:
        load_model()
    except Exception as e:
        logger.warning(f"Model not loaded at startup: {str(e)}")
        logger.warning("Model will be loaded on first request")


class FieldExtractionRequest(BaseModel):
    """Request model for field extraction"""
    fields: Optional[List[str]] = None
    schema: Optional[Dict[str, Any]] = None


class OCRResponse(BaseModel):
    """Response model for OCR extraction"""
    success: bool
    data: Optional[Dict[str, Any]] = None
    markdown: Optional[str] = None
    format: str
    error: Optional[str] = None


# Default invoice fields
DEFAULT_INVOICE_FIELDS = [
    "invoice_number",
    "invoice_date",
    "due_date",
    "vendor_name",
    "vendor_address",
    "customer_name",
    "customer_address",
    "total_amount",
    "subtotal",
    "tax_amount",
    "tax_rate",
    "currency",
    "payment_terms",
    "line_items",
    "notes"
]

# Default invoice schema
DEFAULT_INVOICE_SCHEMA = {
    "invoice_number": "string",
    "invoice_date": "string",
    "due_date": "string",
    "vendor_name": "string",
    "vendor_address": "string",
    "customer_name": "string",
    "customer_address": "string",
    "total_amount": "number",
    "subtotal": "number",
    "tax_amount": "number",
    "tax_rate": "number",
    "currency": "string",
    "payment_terms": "string",
    "line_items": [{
        "description": "string",
        "quantity": "number",
        "unit_price": "number",
        "total": "number"
    }],
    "notes": "string"
}


@app.get("/")
async def root():
    """Root endpoint"""
    return {
        "service": "PDF OCR Service",
        "status": "running",
        "version": "1.0.0"
    }


def ocr_page_with_nanonets(image_path: str, max_new_tokens: int = 1024) -> str:
    """
    Perform OCR on a single image using Nanonets-OCR2-3B model
    
    Args:
        image_path: Path to the image file
        max_new_tokens: Maximum number of tokens to generate
    
    Returns:
        Extracted text from the image
    """
    global model, processor
    
    # Ensure model is loaded
    if model is None or processor is None:
        load_model()
    
    prompt = """Extract the text from the above document as if you were reading it naturally. Return the tables in html format. Return the equations in LaTeX representation. If there is an image in the document and image caption is not present, add a small description of the image inside the <img></img> tag; otherwise, add the image caption inside <img></img>. Watermarks should be wrapped in brackets. Ex: <watermark>OFFICIAL COPY</watermark>. Page numbers should be wrapped in brackets. Ex: <page_number>14</page_number> or <page_number>9/22</page_number>. Prefer using ☐ and ☑ for check boxes."""
    
    image = Image.open(image_path)
    messages = [
        {"role": "system", "content": "You are a helpful assistant."},
        {"role": "user", "content": [
            {"type": "image", "image": f"file://{image_path}"},
            {"type": "text", "text": prompt},
        ]},
    ]
    
    text = processor.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
    inputs = processor(text=[text], images=[image], padding=True, return_tensors="pt")
    
    # Get device from model parameters (more reliable than model.device)
    device = next(model.parameters()).device
    inputs = {k: v.to(device) if hasattr(v, 'to') else v for k, v in inputs.items()}
    
    output_ids = model.generate(**inputs, max_new_tokens=max_new_tokens, do_sample=False)
    generated_ids = [output_ids[len(input_ids):] for input_ids, output_ids in zip(inputs.input_ids, output_ids)]
    
    output_text = processor.batch_decode(generated_ids, skip_special_tokens=True, clean_up_tokenization_spaces=True)
    return output_text[0]


def process_pdf_to_text(pdf_path: str, max_new_tokens: int = 2048) -> str:
    """
    Convert PDF to images and extract text from all pages using PyMuPDF
    
    Args:
        pdf_path: Path to the PDF file
        max_new_tokens: Maximum number of tokens to generate per page
    
    Returns:
        Combined text from all pages
    """
    # Open PDF with PyMuPDF
    pdf_document = fitz.open(pdf_path)
    all_text = []
    
    try:
        for page_num in range(len(pdf_document)):
            logger.info(f"Processing page {page_num + 1}/{len(pdf_document)}")
            
            # Get the page
            page = pdf_document[page_num]
            
            # Convert page to image (pixmap)
            # Use conservative DPI to avoid tensor size issues (1.0x zoom = 72 DPI)
            # We'll resize smartly later if needed
            mat = fitz.Matrix(1.0, 1.0)
            pix = page.get_pixmap(matrix=mat)
            
            # Convert pixmap to PIL Image directly (avoid temp file issues on Windows)
            img_data = pix.tobytes("png")
            img = Image.open(io.BytesIO(img_data))
            
            logger.info(f"Original image size: {img.width}x{img.height}")
            
            # Resize image to a safe size for the model (max 1024px on longest side)
            # Being conservative to avoid tensor size issues
            max_dimension = 1024
            if img.width > max_dimension or img.height > max_dimension:
                ratio = min(max_dimension / img.width, max_dimension / img.height)
                new_size = (int(img.width * ratio), int(img.height * ratio))
                img = img.resize(new_size, Image.Resampling.LANCZOS)
                logger.info(f"Resized to {new_size[0]}x{new_size[1]}")
            
            # Ensure dimensions are divisible by 32 (common requirement for vision models)
            width, height = img.size
            # Round down to nearest multiple of 32, but ensure we stay under 1024
            new_width = min((width // 32) * 32, 1024)
            new_height = min((height // 32) * 32, 1024)
            
            # Make sure dimensions are at least 32
            new_width = max(new_width, 32)
            new_height = max(new_height, 32)
            
            if new_width != width or new_height != height:
                img = img.resize((new_width, new_height), Image.Resampling.LANCZOS)
                logger.info(f"Adjusted to {new_width}x{new_height} (divisible by 32)")
            
            # Convert to RGB if needed (remove alpha channel)
            if img.mode in ('RGBA', 'LA', 'P'):
                background = Image.new('RGB', img.size, (255, 255, 255))
                if img.mode == 'P':
                    img = img.convert('RGBA')
                background.paste(img, mask=img.split()[-1] if img.mode in ('RGBA', 'LA') else None)
                img = background
            elif img.mode != 'RGB':
                img = img.convert('RGB')
            
            # Save to temporary file for OCR processing
            temp_img_path = None
            try:
                with tempfile.NamedTemporaryFile(mode='wb', delete=False, suffix='.jpg') as temp_img:
                    img.save(temp_img, format='JPEG', quality=95)
                    temp_img_path = temp_img.name
                
                # Extract text from image
                page_text = ocr_page_with_nanonets(temp_img_path, max_new_tokens)
                all_text.append(f"--- Page {page_num + 1} ---\n{page_text}")
            finally:
                # Clean up temporary image (retry on Windows if file is locked)
                if temp_img_path and os.path.exists(temp_img_path):
                    try:
                        os.unlink(temp_img_path)
                    except PermissionError:
                        # On Windows, file might still be locked - try to close handles first
                        import time
                        time.sleep(0.1)
                        try:
                            os.unlink(temp_img_path)
                        except Exception as e:
                            logger.warning(f"Could not delete temp file {temp_img_path}: {e}")
        
        return "\n\n".join(all_text)
    
    finally:
        # Close PDF document
        pdf_document.close()


def extract_structured_data(markdown_text: str, schema: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """
    Extract structured data from markdown text using simple parsing
    
    Args:
        markdown_text: The OCR extracted text
        schema: Optional schema to guide extraction
    
    Returns:
        Structured data dictionary
    """
    # This is a simplified extraction - you may want to use an LLM for better results
    # For now, return the raw text with some basic structure
    return {
        "text": markdown_text,
        "extracted": True
    }


@app.get("/health")
async def health_check():
    """Health check endpoint"""
    global model, processor, tokenizer
    
    try:
        if model is None or processor is None or tokenizer is None:
            return JSONResponse(
                status_code=503,
                content={
                    "status": "initializing",
                    "message": "Model not loaded yet"
                }
            )
        
        return {
            "status": "healthy",
            "model": MODEL_PATH,
            "model_loaded": True
        }
    except Exception as e:
        return JSONResponse(
            status_code=503,
            content={
                "status": "unhealthy",
                "error": str(e)
            }
        )


@app.post("/extract/invoice", response_model=OCRResponse)
async def extract_invoice(
    file: UploadFile = File(...),
    use_schema: bool = True,
    max_new_tokens: int = 2048
):
    """
    Extract structured data from an invoice PDF
    
    Args:
        file: PDF file to extract data from
        use_schema: Whether to use JSON schema (True) or field extraction (False)
        max_new_tokens: Maximum number of tokens to generate per page
    
    Returns:
        OCRResponse with extracted data
    """
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(
            status_code=400,
            detail="Only PDF files are supported"
        )
    
    temp_file_path = None
    try:
        # Save uploaded file to temporary location
        with tempfile.NamedTemporaryFile(delete=False, suffix='.pdf') as temp_file:
            content = await file.read()
            temp_file.write(content)
            temp_file_path = temp_file.name
        
        logger.info(f"Processing invoice: {file.filename}")
        
        # Extract text from PDF using OCR
        markdown_text = process_pdf_to_text(temp_file_path, max_new_tokens)
        
        # Extract structured data
        if use_schema:
            extracted_data = extract_structured_data(markdown_text, DEFAULT_INVOICE_SCHEMA)
            extraction_format = "structured_json"
        else:
            extracted_data = extract_structured_data(markdown_text)
            extraction_format = "text_extraction"
        
        logger.info(f"Successfully extracted data from: {file.filename}")
        
        return OCRResponse(
            success=True,
            data=extracted_data,
            markdown=markdown_text,
            format=extraction_format
        )
        
    except Exception as e:
        logger.error(f"Error processing file: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail=f"Error processing PDF: {str(e)}"
        )
    
    finally:
        # Clean up temporary file
        if temp_file_path and os.path.exists(temp_file_path):
            try:
                os.unlink(temp_file_path)
            except Exception as e:
                logger.warning(f"Failed to delete temporary file: {e}")


@app.post("/extract/custom", response_model=OCRResponse)
async def extract_custom(
    file: UploadFile = File(...),
    fields: Optional[str] = None,
    schema: Optional[str] = None,
    max_new_tokens: int = 2048
):
    """
    Extract custom fields or schema from a PDF
    
    Args:
        file: PDF file to extract data from
        fields: Comma-separated list of fields to extract
        schema: JSON schema string for extraction
        max_new_tokens: Maximum number of tokens to generate per page
    
    Returns:
        OCRResponse with extracted data
    """
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(
            status_code=400,
            detail="Only PDF files are supported"
        )
    
    temp_file_path = None
    try:
        # Save uploaded file to temporary location
        with tempfile.NamedTemporaryFile(delete=False, suffix='.pdf') as temp_file:
            content = await file.read()
            temp_file.write(content)
            temp_file_path = temp_file.name
        
        logger.info(f"Processing document: {file.filename}")
        
        # Extract text from PDF using OCR
        markdown_text = process_pdf_to_text(temp_file_path, max_new_tokens)
        
        # Determine extraction mode
        if schema:
            schema_dict = json.loads(schema)
            extracted_data = extract_structured_data(markdown_text, schema_dict)
            extraction_format = "custom_schema"
        elif fields:
            field_list = [f.strip() for f in fields.split(',')]
            extracted_data = extract_structured_data(markdown_text, {"fields": field_list})
            extraction_format = "custom_fields"
        else:
            # Default to markdown if no fields or schema specified
            extracted_data = {"markdown": markdown_text}
            extraction_format = "markdown"
        
        logger.info(f"Successfully extracted data from: {file.filename}")
        
        return OCRResponse(
            success=True,
            data=extracted_data,
            format=extraction_format
        )
        
    except Exception as e:
        logger.error(f"Error processing file: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail=f"Error processing PDF: {str(e)}"
        )
    
    finally:
        # Clean up temporary file
        if temp_file_path and os.path.exists(temp_file_path):
            try:
                os.unlink(temp_file_path)
            except Exception as e:
                logger.warning(f"Failed to delete temporary file: {e}")


@app.post("/extract/markdown")
async def extract_markdown(
    file: UploadFile = File(...),
    max_new_tokens: int = 2048
):
    """
    Extract markdown from a PDF
    
    Args:
        file: PDF file to extract markdown from
        max_new_tokens: Maximum number of tokens to generate per page
    
    Returns:
        Markdown text
    """
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(
            status_code=400,
            detail="Only PDF files are supported"
        )
    
    temp_file_path = None
    try:
        # Save uploaded file to temporary location
        with tempfile.NamedTemporaryFile(delete=False, suffix='.pdf') as temp_file:
            content = await file.read()
            temp_file.write(content)
            temp_file_path = temp_file.name
        
        logger.info(f"Processing document: {file.filename}")
        
        # Extract text from PDF using OCR
        markdown_text = process_pdf_to_text(temp_file_path, max_new_tokens)
        
        logger.info(f"Successfully extracted markdown from: {file.filename}")
        
        return {
            "success": True,
            "markdown": markdown_text,
            "filename": file.filename
        }
        
    except Exception as e:
        logger.error(f"Error processing file: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail=f"Error processing PDF: {str(e)}"
        )
    
    finally:
        # Clean up temporary file
        if temp_file_path and os.path.exists(temp_file_path):
            try:
                os.unlink(temp_file_path)
            except Exception as e:
                logger.warning(f"Failed to delete temporary file: {e}")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)

