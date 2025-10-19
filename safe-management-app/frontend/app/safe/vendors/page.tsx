'use client';

import { useState, useEffect } from 'react';
import { Download, Pencil, Copy, Check, Store, Plus, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useSafe } from '@/app/providers/SafeProvider';
import { vendorService, type Vendor } from '@/lib/services/vendorService';
import { VendorModal } from './components/VendorModal';

export default function VendorsPage() {
  const { session } = useSafe();
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'address-book' | 'performance'>('address-book');
  const [copiedAddress, setCopiedAddress] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<Vendor | undefined>(undefined);

  useEffect(() => {
    if (!session?.id) {
      setLoading(false);
      return;
    }
    
    loadVendors(session.id);
  }, [session?.id]);

  const loadVendors = async (sessionId: string) => {
    try {
      setLoading(true);
      const data = await vendorService.getVendors(sessionId);
      setVendors(data);
      setError(null);
    } catch (err) {
      console.error('Error loading vendors:', err);
      setError('Failed to load vendors');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyAddress = (address: string) => {
    navigator.clipboard.writeText(address);
    setCopiedAddress(address);
    setTimeout(() => setCopiedAddress(null), 2000);
  };

  const handleImportFile = (fileType: 'csv' | 'json') => {
    if (!session?.id) {
      alert('No active session');
      return;
    }

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = fileType === 'csv' ? '.csv' : '.json';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file || !session?.id) return;

      try {
        const vendorsData = fileType === 'csv' 
          ? await vendorService.parseCSV(file)
          : await vendorService.parseJSON(file);
          
        const result = await vendorService.importVendors(session.id, { vendors: vendorsData });
        
        // Show results
        const totalImported = result.imported.length;
        const totalSkipped = result.skipped.length;
        const totalFailed = result.failed.length;
        
        alert(`Import complete!\n\nImported: ${totalImported}\nSkipped: ${totalSkipped}\nFailed: ${totalFailed}`);
        
        // Reload vendors
        loadVendors(session.id);
      } catch (err) {
        console.error(`Error importing ${fileType.toUpperCase()}:`, err);
        alert(`Failed to import ${fileType.toUpperCase()}: ${err instanceof Error ? err.message : 'Unknown error'}`);
      }
    };
    input.click();
  };

  const formatAddress = (address: string) => {
    if (address.length < 42) return address;
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const getInitials = (name: string) => {
    const words = name.split(' ');
    if (words.length >= 2) {
      return (words[0][0] + words[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const getAvatarColor = (name: string) => {
    const colors = [
      'bg-red-200',
      'bg-blue-200',
      'bg-green-200',
      'bg-yellow-200',
      'bg-purple-200',
      'bg-pink-200',
      'bg-indigo-200',
      'bg-cyan-200',
    ];
    const index = name.charCodeAt(0) % colors.length;
    return colors[index];
  };

  const handleAddVendor = () => {
    setEditingVendor(undefined);
    setIsModalOpen(true);
  };

  const handleEditVendor = (vendor: Vendor) => {
    setEditingVendor(vendor);
    setIsModalOpen(true);
  };

  const handleModalSuccess = () => {
    if (session?.id) {
      loadVendors(session.id);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading vendors...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Breadcrumbs */}
      <div className="px-20 py-9">
        <div className="flex items-center gap-2">
          <span className="text-sm text-[#292524]">Vendors</span>
        </div>
      </div>

      {/* Header */}
      <div className="px-6 pb-6">
        <div className="max-w-[1200px] mx-auto">
          <div className="flex items-center justify-between mb-2">
            <h1 className="text-2xl font-semibold text-[#292524]">Manage Vendors</h1>
            <div className="flex gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="gap-2">
                    <Download className="h-4 w-4" />
                    Import
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => handleImportFile('csv')}>
                    Import CSV
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleImportFile('json')}>
                    Import JSON
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button
                className="gap-2"
                onClick={handleAddVendor}
              >
                <Plus className="h-4 w-4" />
                Add Vendor
              </Button>
            </div>
          </div>

          {/* Tabs */}
          <div className="border-b border-[#E7E5E4]">
            <div className="flex gap-2">
              <button
                className={`px-2.5 py-2 text-sm relative ${
                  activeTab === 'address-book'
                    ? 'text-[#292524] border-b-2 border-[#DC2626]'
                    : 'text-[#78716C]'
                }`}
                onClick={() => setActiveTab('address-book')}
              >
                Address book ({vendors.length})
              </button>
              <button
                className={`px-2.5 py-2 text-sm relative ${
                  activeTab === 'performance'
                    ? 'text-[#292524] border-b-2 border-[#DC2626]'
                    : 'text-[#78716C]'
                }`}
                onClick={() => setActiveTab('performance')}
              >
                Performance
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6">
        <div className="max-w-[1200px] mx-auto">
          {activeTab === 'address-book' && (
            <div className="bg-white border border-[#E7E5E4] rounded-lg p-4">
              {error && (
                <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-600">
                  {error}
                </div>
              )}

              {vendors.length === 0 ? (
                <div className="text-center py-12">
                  <Store className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">No vendors yet</h3>
                  <p className="text-gray-600 mb-4">
                    Add vendors manually or import a CSV/JSON file to add vendors to your address book.
                  </p>
                  <div className="flex gap-2 justify-center">
                    <Button onClick={handleAddVendor}>
                      <Plus className="h-4 w-4 mr-2" />
                      Add Vendor
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" className="gap-2">
                          <Download className="h-4 w-4" />
                          Import
                          <ChevronDown className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleImportFile('csv')}>
                          Import CSV
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleImportFile('json')}>
                          Import JSON
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              ) : (
                <div className="space-y-0">
                  {vendors.map((vendor) => (
                    <div
                      key={vendor.id}
                      className="flex items-center py-2 border-b border-gray-100 last:border-0"
                    >
                      {/* Vendor Name with Avatar */}
                      <div className="flex items-center gap-2 w-[240px] px-4">
                        <div className={`w-10 h-10 rounded-full ${getAvatarColor(vendor.name)} flex items-center justify-center text-sm font-medium text-[#292524]`}>
                          {getInitials(vendor.name)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-[#292524] truncate">
                            {vendor.name}
                          </div>
                        </div>
                      </div>

                      {/* Address with Copy */}
                      <div className="flex-1 px-2">
                        <div className="inline-flex items-center gap-1 bg-white rounded-lg px-2 py-1">
                          <button
                            onClick={() => handleCopyAddress(vendor.address)}
                            className="text-sm text-[#292524] hover:text-[#57534E] font-mono flex items-center gap-2 transition-colors"
                            title={vendor.address}
                          >
                            {vendor.address}
                            {copiedAddress === vendor.address ? (
                              <Check className="h-3 w-3 text-green-600" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Network */}
                      <div className="w-[128px] px-4">
                        <Badge variant="outline" className="gap-1">
                          <div className="w-3 h-3 rounded-full bg-gradient-to-br from-purple-400 to-blue-500" />
                          ETH
                        </Badge>
                      </div>

                      {/* Date Added */}
                      <div className="w-[156px] px-4">
                        <span className="text-sm text-[#292524]">
                          {formatDate(vendor.createdAt)}
                        </span>
                      </div>

                      {/* Status */}
                      <div className="w-[104px] px-2 flex justify-end">
                        <Badge
                          variant="secondary"
                          className="bg-[#65A30D]/10 text-[#65A30D] border-transparent"
                        >
                          Active
                        </Badge>
                      </div>

                      {/* Edit Button */}
                      <div className="w-[36px] px-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-9 w-9"
                          onClick={() => handleEditVendor(vendor)}
                        >
                          <Pencil className="h-4 w-4 text-[#78716C]" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'performance' && (
            <div className="bg-white border border-[#E7E5E4] rounded-lg p-8 text-center">
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Performance Metrics</h3>
              <p className="text-gray-600">
                Vendor performance metrics will be available soon.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Vendor Modal */}
      {session?.id && (
        <VendorModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSuccess={handleModalSuccess}
          sessionId={session.id}
          vendor={editingVendor}
        />
      )}
    </div>
  );
}

