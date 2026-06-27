import React, { useState, useEffect } from 'react';
import { BuildingOfficeIcon } from '@heroicons/react/24/outline';
import withConfirmDialog from '../components/withConfirmDialog';

const Settings = ({ confirmDialog }) => {
  const [loading, setLoading] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [isFormValid, setIsFormValid] = useState(false);
  const [generalSettings, setGeneralSettings] = useState({
    companyName: '',
    address: '',
    phone: '',
    email: '',
    website: '',
    logo_path: null
  });

  useEffect(() => {
    loadSettings();
  }, []);

  // Real-time form validation
  useEffect(() => {
    validateForm();
  }, [generalSettings]);

  const validateForm = () => {
    const newErrors = {};

    // Required field validation
    if (!generalSettings.companyName.trim()) {
      newErrors.companyName = 'Company name is required';
    }

    // Email validation
    if (generalSettings.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(generalSettings.email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    // Phone validation: allow common formats (spaces, dashes, leading zero, country code)
    if (generalSettings.phone) {
      const digitsOnly = generalSettings.phone.replace(/[\s\-\(\)\.]/g, '');
      const hasEnoughDigits = /^[\+]?[\d]{9,16}$/.test(digitsOnly);
      if (!hasEnoughDigits) {
        newErrors.phone = 'Please enter a valid phone number (9–16 digits, optional + or spaces/dashes)';
      }
    }

    // Website validation (basic)
    if (generalSettings.website && !/^https?:\/\/.+/.test(generalSettings.website) && !/^www\..+/.test(generalSettings.website)) {
      newErrors.website = 'Please enter a valid website URL (e.g., https://example.com or www.example.com)';
    }

    setFormErrors(newErrors);
    setIsFormValid(Object.keys(newErrors).length === 0 && generalSettings.companyName.trim());
  };

  const loadSettings = async () => {
    try {
      if (window.electronAPI) {
        const settings = await window.electronAPI.storageGetCompanySettings();
        if (settings) {
          // Map the data to match our form structure
          setGeneralSettings({
            companyName: settings.name || settings.companyName || '',
            address: settings.address || '',
            phone: settings.phone || '',
            email: settings.email || '',
            website: settings.website || '',
            logo_path: settings.logo_path || null
          });
        }
      } else {
        console.error('Electron API not available - cannot load settings');
        confirmDialog.confirmAction({
          title: 'API Error',
          message: 'Unable to connect to the application backend. Please restart the application.',
          type: 'danger',
          confirmText: 'OK',
          onConfirm: () => {}
        });
      }
    } catch (error) {
      console.error('Error loading settings:', error);
      confirmDialog.confirmAction({
        title: 'Load Failed',
        message: `Error loading company settings: ${error.message || 'Unknown error occurred'}`,
        type: 'danger',
        confirmText: 'OK',
        onConfirm: () => {}
      });
    }
  };

  const handleLogoUpload = (event) => {
    const file = event.target.files[0];
    if (file) {
      // Check file type
      if (!file.type.startsWith('image/')) {
        confirmDialog.confirmAction({
          title: 'Invalid File Type',
          message: 'Please select an image file (JPG, PNG, GIF, etc.).',
          type: 'warning',
          confirmText: 'OK',
          onConfirm: () => {}
        });
        return;
      }
      
      // Check file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        confirmDialog.confirmAction({
          title: 'File Too Large',
          message: 'File size must be less than 5MB. Please select a smaller image.',
          type: 'warning',
          confirmText: 'OK',
          onConfirm: () => {}
        });
        return;
      }
      
      // Create a preview URL
      const reader = new FileReader();
      reader.onload = (e) => {
        setGeneralSettings({
          ...generalSettings,
          logo_path: e.target.result
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleLogoRemove = () => {
    confirmDialog.confirmDelete({
      title: 'Remove Company Logo',
      message: 'Are you sure you want to remove the company logo? This action cannot be undone.',
      itemName: 'Company Logo',
      onConfirm: () => {
        setGeneralSettings({
          ...generalSettings,
          logo_path: null
        });
        confirmDialog.confirmAction({
          title: 'Logo Removed',
          message: 'Company logo has been removed successfully.',
          type: 'success',
          confirmText: 'OK',
          onConfirm: () => {}
        });
      }
    });
  };

  const handleEdit = () => {
    setEditMode(true);
  };

  const handleCancelEdit = () => {
    setEditMode(false);
    setFormErrors({});
    // Reload settings to reset any unsaved changes
    loadSettings();
  };

  const handleGeneralSave = async () => {
    // Validate form
    if (!isFormValid) {
      confirmDialog.confirmAction({
        title: 'Form Validation Error',
        message: 'Please fix the form errors before saving. Check the highlighted fields for details.',
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }

    // Show confirmation dialog before saving
    confirmDialog.confirmSave({
      title: 'Save Company Settings',
      message: 'Are you sure you want to save these company settings? This will update your company information across the entire application.',
      onConfirm: async () => {
          setLoading(true);
          try {
            if (window.electronAPI) {
        // Map form data to storage format
        const settingsToSave = {
          name: generalSettings.companyName,
          address: generalSettings.address,
          phone: generalSettings.phone,
          email: generalSettings.email,
          website: generalSettings.website,
          logo_path: generalSettings.logo_path,
          currency: 'PKR',
          timezone: 'UTC',
          date_format: 'YYYY-MM-DD',
          language: 'en'
        };
        
        // Use the specialized company settings method
        await window.electronAPI.storageUpdateCompanySettings(settingsToSave);
        
              // Show success message
              confirmDialog.confirmAction({
                title: 'Settings Saved',
                message: 'Company settings saved successfully! Your company information has been updated across the application.',
                type: 'success',
                confirmText: 'OK',
                onConfirm: () => {
                  setEditMode(false);
                  // Trigger a custom event to refresh company data across the app
                  window.dispatchEvent(new CustomEvent('companySettingsUpdated'));
                }
              });
            } else {
              console.error('Electron API not available - cannot save settings');
              confirmDialog.confirmAction({
                title: 'Save Failed',
                message: 'Unable to connect to the application backend. Please restart the application.',
                type: 'danger',
                confirmText: 'OK',
                onConfirm: () => {}
              });
            }
          } catch (error) {
            console.error('Error saving company settings:', error);
            console.error('Error details:', {
              message: error.message,
              stack: error.stack,
              name: error.name
            });
            confirmDialog.confirmAction({
              title: 'Save Failed',
              message: `Error saving settings: ${error.message || 'Unknown error'}. Please try again.`,
              type: 'danger',
              confirmText: 'OK',
              onConfirm: () => {}
            });
          } finally {
            setLoading(false);
          }
        }
      });
    };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Company Settings</h1>
          <p className="text-gray-600">
            {editMode ? 'Edit your company information and branding' : 'View your company information and branding'}
          </p>
        </div>
        <div className="flex space-x-3">
          {!editMode ? (
            <button
              onClick={handleEdit}
              className="btn-primary"
            >
              Edit Company Info
            </button>
          ) : (
            <>
              <button
                onClick={handleCancelEdit}
                className="btn-secondary"
                disabled={loading}
              >
                Cancel
              </button>
              <button
                onClick={handleGeneralSave}
                disabled={loading || !isFormValid}
                className={`btn-primary ${(!isFormValid || loading) ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                {loading ? 'Saving...' : 'Save Changes'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Company Information Section */}
      <div className="space-y-6">
        <div className="card">
          <div className="card-header">
            <h3 className="text-lg font-medium text-gray-900">Company Information</h3>
            <p className="text-sm text-gray-600">Update your company details and contact information</p>
          </div>
          <div className="card-body">
            {/* Company Logo Section */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-3">
                Company Logo
              </label>
              <div className="flex items-center space-x-4">
                <div className="w-20 h-20 bg-gray-100 rounded-lg flex items-center justify-center overflow-hidden border-2 border-gray-200">
                  {generalSettings.logo_path ? (
                    <img 
                      src={generalSettings.logo_path} 
                      alt="Company Logo" 
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <BuildingOfficeIcon className="w-8 h-8 text-gray-400" />
                  )}
                </div>
                {editMode ? (
                  <div className="flex flex-col space-y-2">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                      id="logo-upload"
                    />
                    <label
                      htmlFor="logo-upload"
                      className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 cursor-pointer transition-colors"
                    >
                      Upload Logo
                    </label>
                    {generalSettings.logo_path && (
                      <button
                        onClick={handleLogoRemove}
                        className="px-4 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 transition-colors"
                      >
                        Remove Logo
                      </button>
                    )}
                    <p className="text-xs text-gray-500">
                      Recommended size: 200x200px. Max file size: 5MB
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm text-gray-600">
                      {generalSettings.logo_path ? 'Logo is set' : 'No logo uploaded'}
                    </p>
                    <p className="text-xs text-gray-500">
                      Click "Edit Company Info" to change logo
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Company Name
                </label>
                {editMode ? (
                  <>
                    <input
                      type="text"
                      value={generalSettings.companyName}
                      onChange={(e) => setGeneralSettings({ ...generalSettings, companyName: e.target.value })}
                      className={`input ${formErrors.companyName ? 'border-red-500' : ''}`}
                      placeholder="Enter company name"
                    />
                    {formErrors.companyName && (
                      <p className="mt-1 text-sm text-red-600">{formErrors.companyName}</p>
                    )}
                  </>
                ) : (
                  <div className="p-3 bg-gray-50 border border-gray-200 rounded-md">
                    <p className="text-gray-900">{generalSettings.companyName || 'No company name set'}</p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Phone Number
                </label>
                {editMode ? (
                  <>
                    <input
                      type="tel"
                      value={generalSettings.phone}
                      onChange={(e) => setGeneralSettings({ ...generalSettings, phone: e.target.value })}
                      className={`input ${formErrors.phone ? 'border-red-500' : ''}`}
                      placeholder="Enter phone number"
                    />
                    {formErrors.phone && (
                      <p className="mt-1 text-sm text-red-600">{formErrors.phone}</p>
                    )}
                  </>
                ) : (
                  <div className="p-3 bg-gray-50 border border-gray-200 rounded-md">
                    <p className="text-gray-900">{generalSettings.phone || 'No phone number set'}</p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Email Address
                </label>
                {editMode ? (
                  <>
                    <input
                      type="email"
                      value={generalSettings.email}
                      onChange={(e) => setGeneralSettings({ ...generalSettings, email: e.target.value })}
                      className={`input ${formErrors.email ? 'border-red-500' : ''}`}
                      placeholder="Enter email address"
                    />
                    {formErrors.email && (
                      <p className="mt-1 text-sm text-red-600">{formErrors.email}</p>
                    )}
                  </>
                ) : (
                  <div className="p-3 bg-gray-50 border border-gray-200 rounded-md">
                    <p className="text-gray-900">{generalSettings.email || 'No email address set'}</p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Website
                </label>
                {editMode ? (
                  <>
                    <input
                      type="url"
                      value={generalSettings.website}
                      onChange={(e) => setGeneralSettings({ ...generalSettings, website: e.target.value })}
                      className={`input ${formErrors.website ? 'border-red-500' : ''}`}
                      placeholder="Enter website URL"
                    />
                    {formErrors.website && (
                      <p className="mt-1 text-sm text-red-600">{formErrors.website}</p>
                    )}
                  </>
                ) : (
                  <div className="p-3 bg-gray-50 border border-gray-200 rounded-md">
                    <p className="text-gray-900">{generalSettings.website || 'No website set'}</p>
                  </div>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Address
                </label>
                {editMode ? (
                  <textarea
                    value={generalSettings.address}
                    onChange={(e) => setGeneralSettings({ ...generalSettings, address: e.target.value })}
                    rows={3}
                    className="input"
                    placeholder="Enter company address"
                  />
                ) : (
                  <div className="p-3 bg-gray-50 border border-gray-200 rounded-md">
                    <p className="text-gray-900 whitespace-pre-wrap">{generalSettings.address || 'No address set'}</p>
                  </div>
                )}
              </div>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
};

export default withConfirmDialog(Settings);