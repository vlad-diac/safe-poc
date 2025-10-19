const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export interface Vendor {
  id: string;
  sessionId: string;
  name: string;
  address: string;
  description?: string;
  category?: string;
  createdAt: string;
  updatedAt: string;
  taskCount?: number;
  totalSpent?: number;
  lastPaymentDate?: string;
  tasks?: {
    id: string;
    amount: string;
    token: string;
    status: string;
    month: Date;
  }[];
}

export interface CreateVendorRequest {
  name: string;
  address: string;
  description?: string;
  category?: string;
}

export interface UpdateVendorRequest {
  name?: string;
  address?: string;
  description?: string;
  category?: string;
}

export interface ImportVendorsRequest {
  vendors: CreateVendorRequest[];
}

export interface ImportVendorsResponse {
  imported: Vendor[];
  failed: Array<{ data: CreateVendorRequest; error: string }>;
  skipped: Array<{ data: CreateVendorRequest; reason: string; vendor: Vendor }>;
}

export const vendorService = {
  /**
   * Get all vendors for a session
   */
  async getVendors(sessionId: string, status?: string): Promise<Vendor[]> {
    const params = new URLSearchParams();
    if (status) params.append('status', status);
    
    const url = `${API_URL}/api/vendors/${sessionId}${params.toString() ? `?${params.toString()}` : ''}`;
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error('Failed to fetch vendors');
    }
    
    return response.json();
  },

  /**
   * Get a single vendor by ID
   */
  async getVendor(sessionId: string, vendorId: string): Promise<Vendor> {
    const response = await fetch(`${API_URL}/api/vendors/${sessionId}/vendor/${vendorId}`);
    
    if (!response.ok) {
      throw new Error('Failed to fetch vendor');
    }
    
    return response.json();
  },

  /**
   * Create a new vendor
   */
  async createVendor(sessionId: string, data: CreateVendorRequest): Promise<Vendor> {
    const response = await fetch(`${API_URL}/api/vendors/${sessionId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to create vendor');
    }
    
    return response.json();
  },

  /**
   * Update a vendor
   */
  async updateVendor(sessionId: string, vendorId: string, data: UpdateVendorRequest): Promise<Vendor> {
    const response = await fetch(`${API_URL}/api/vendors/${sessionId}/vendor/${vendorId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to update vendor');
    }
    
    return response.json();
  },

  /**
   * Delete a vendor
   */
  async deleteVendor(sessionId: string, vendorId: string): Promise<void> {
    const response = await fetch(`${API_URL}/api/vendors/${sessionId}/vendor/${vendorId}`, {
      method: 'DELETE',
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to delete vendor');
    }
  },

  /**
   * Import vendors from CSV
   */
  async importVendors(sessionId: string, data: ImportVendorsRequest): Promise<ImportVendorsResponse> {
    const response = await fetch(`${API_URL}/api/vendors/${sessionId}/import`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });
    
    if (!response.ok) {
      throw new Error('Failed to import vendors');
    }
    
    return response.json();
  },

  /**
   * Parse JSON file to vendor data
   * Supports multiple formats:
   * 1. Safe wallet export format (with addressBook)
   * 2. Simple array of vendors
   * 3. Object with vendors array
   */
  async parseJSON(file: File): Promise<CreateVendorRequest[]> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (e) => {
        try {
          const text = e.target?.result as string;
          const data = JSON.parse(text);
          const vendors: CreateVendorRequest[] = [];
          
          // Format 1: Safe wallet export format
          if (data.version && data.data?.addressBook) {
            console.log('[VendorService] Detected Safe wallet export format');
            const addressBook = data.data.addressBook;
            
            // Iterate through all chain IDs
            Object.keys(addressBook).forEach((chainId) => {
              const chainAddresses = addressBook[chainId];
              
              // Each entry is address -> name
              Object.entries(chainAddresses).forEach(([address, name]) => {
                vendors.push({
                  name: name as string,
                  address: address,
                  category: `Chain ${chainId}`,
                  description: undefined,
                });
              });
            });
            
            if (vendors.length === 0) {
              throw new Error('No vendors found in Safe wallet export');
            }
          }
          // Format 2: Simple array of vendors
          else if (Array.isArray(data)) {
            console.log('[VendorService] Detected simple array format');
            data.forEach((item: any) => {
              if (!item.name || !item.address) {
                throw new Error('Each vendor must have "name" and "address" fields');
              }
              
              vendors.push({
                name: item.name,
                address: item.address,
                description: item.description || undefined,
                category: item.category || undefined,
              });
            });
          }
          // Format 3: Object with vendors array
          else if (data.vendors && Array.isArray(data.vendors)) {
            console.log('[VendorService] Detected vendors array format');
            data.vendors.forEach((item: any) => {
              if (!item.name || !item.address) {
                throw new Error('Each vendor must have "name" and "address" fields');
              }
              
              vendors.push({
                name: item.name,
                address: item.address,
                description: item.description || undefined,
                category: item.category || undefined,
              });
            });
          }
          else {
            throw new Error('Unsupported JSON format. Please use Safe wallet export, vendor array, or vendors object format.');
          }
          
          console.log(`[VendorService] Parsed ${vendors.length} vendors from JSON`);
          resolve(vendors);
        } catch (error) {
          reject(error instanceof Error ? error : new Error('Failed to parse JSON'));
        }
      };
      
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsText(file);
    });
  },

  /**
   * Parse CSV file to vendor data
   */
  async parseCSV(file: File): Promise<CreateVendorRequest[]> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (e) => {
        try {
          const text = e.target?.result as string;
          const lines = text.split('\n').filter(line => line.trim());
          
          if (lines.length < 2) {
            throw new Error('CSV file must contain headers and at least one row');
          }
          
          const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
          const nameIndex = headers.findIndex(h => h.includes('name'));
          const addressIndex = headers.findIndex(h => h.includes('address'));
          const descriptionIndex = headers.findIndex(h => h.includes('description'));
          const categoryIndex = headers.findIndex(h => h.includes('category'));
          
          if (nameIndex === -1 || addressIndex === -1) {
            throw new Error('CSV must contain "name" and "address" columns');
          }
          
          const vendors: CreateVendorRequest[] = [];
          
          for (let i = 1; i < lines.length; i++) {
            const values = lines[i].split(',').map(v => v.trim());
            
            if (values.length > nameIndex && values.length > addressIndex) {
              vendors.push({
                name: values[nameIndex],
                address: values[addressIndex],
                description: descriptionIndex !== -1 ? values[descriptionIndex] : undefined,
                category: categoryIndex !== -1 ? values[categoryIndex] : undefined,
              });
            }
          }
          
          resolve(vendors);
        } catch (error) {
          reject(error);
        }
      };
      
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsText(file);
    });
  },
};
