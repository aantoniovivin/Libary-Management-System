import { AlertTriangle } from "lucide-react";
import Modal from "./Modal";

function ConfirmDialog({
  title,
  description,
  confirmLabel = "Confirm",
  isWorking = false,
  onClose,
  onConfirm,
}) {
  return (
    <Modal title={title} description={description} onClose={onClose} size="small">
      <div className="confirmation-content">
        <span className="confirmation-icon"><AlertTriangle size={21} /></span>
        <p>This action may affect your library records.</p>
      </div>
      <div className="modal-actions">
        <button className="button button-secondary" type="button" onClick={onClose} disabled={isWorking}>
          Cancel
        </button>
        <button className="button button-danger" type="button" onClick={onConfirm} disabled={isWorking}>
          {isWorking ? "Working..." : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export default ConfirmDialog;
