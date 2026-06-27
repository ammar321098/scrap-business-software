import React from 'react';
import ConfirmDialog from './ConfirmDialog';
import useConfirmDialog from '../hooks/useConfirmDialog';

const withConfirmDialog = (WrappedComponent) => {
  return function WithConfirmDialogComponent(props) {
    const confirmDialog = useConfirmDialog();

    return (
      <>
        <WrappedComponent {...props} confirmDialog={confirmDialog} />
        <ConfirmDialog
          isOpen={confirmDialog.dialogState.isOpen}
          onClose={confirmDialog.hideConfirmDialog}
          onConfirm={confirmDialog.handleConfirm}
          title={confirmDialog.dialogState.title}
          message={confirmDialog.dialogState.message}
          type={confirmDialog.dialogState.type}
          confirmText={confirmDialog.dialogState.confirmText}
          cancelText={confirmDialog.dialogState.cancelText}
          isLoading={confirmDialog.dialogState.isLoading}
        />
      </>
    );
  };
};

export default withConfirmDialog;





