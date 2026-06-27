import { useState } from 'react';

const useConfirmDialog = () => {
  const [dialogState, setDialogState] = useState({
    isOpen: false,
    title: '',
    message: '',
    type: 'warning',
    confirmText: 'Confirm',
    cancelText: 'Cancel',
    onConfirm: null,
    isLoading: false
  });

  const showConfirmDialog = ({
    title,
    message,
    type = 'warning',
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    onConfirm
  }) => {
    setDialogState({
      isOpen: true,
      title,
      message,
      type,
      confirmText,
      cancelText,
      onConfirm: onConfirm || (() => {}),
      isLoading: false
    });
  };

  const hideConfirmDialog = () => {
    setDialogState(prev => ({
      ...prev,
      isOpen: false,
      isLoading: false
    }));
  };

  const setLoading = (isLoading) => {
    setDialogState(prev => ({
      ...prev,
      isLoading
    }));
  };

  const handleConfirm = async () => {
    try {
      setLoading(true);
      if (dialogState.onConfirm) {
        await dialogState.onConfirm();
      }
      hideConfirmDialog();
    } catch (error) {
      console.error('Confirmation action failed:', error);
      setLoading(false);
      // Don't hide dialog on error, let user retry
    }
  };

  // Convenience methods for common operations
  const confirmDelete = ({ title = 'Delete Item', message, onConfirm, itemName }) => {
    showConfirmDialog({
      title,
      message: message || `Are you sure you want to delete "${itemName}"? This action cannot be undone.`,
      type: 'danger',
      confirmText: 'Delete',
      onConfirm
    });
  };

  const confirmUpdate = ({ title = 'Update Item', message, onConfirm, itemName }) => {
    showConfirmDialog({
      title,
      message: message || `Are you sure you want to update "${itemName}"?`,
      type: 'warning',
      confirmText: 'Update',
      onConfirm
    });
  };

  const confirmSave = ({ title = 'Save Changes', message, onConfirm, itemName }) => {
    showConfirmDialog({
      title,
      message: message || `Are you sure you want to save changes to "${itemName}"?`,
      type: 'info',
      confirmText: 'Save',
      onConfirm
    });
  };

  const confirmAction = ({ title = 'Confirm Action', message, type = 'warning', confirmText = 'Confirm', onConfirm }) => {
    showConfirmDialog({
      title,
      message,
      type,
      confirmText,
      onConfirm
    });
  };

  return {
    dialogState,
    showConfirmDialog,
    hideConfirmDialog,
    handleConfirm,
    setLoading,
    confirmDelete,
    confirmUpdate,
    confirmSave,
    confirmAction
  };
};

export default useConfirmDialog;





