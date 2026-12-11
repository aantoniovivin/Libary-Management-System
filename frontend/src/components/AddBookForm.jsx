import { useState } from "react";
import { BookPlus, Save } from "lucide-react";
import api from "../api/axiosClient";
import Modal from "./Modal";

function AddBookForm({ categories, book = null, onClose, onSaved }) {
  const isEditing = Boolean(book);
  const borrowedCount = book
    ? Math.max(0, book.total_copies - book.available_copies)
    : 0;
  const [form, setForm] = useState(() => ({
    title: book?.title || "",
    author: book?.author || "",
    isbn: book?.isbn || "",
    category: book?.category || "General",
    total_copies: book?.total_copies || 1,
    price: book?.price ?? "",
  }));
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    const payload = {
      title: form.title.trim(),
      author: form.author.trim(),
      isbn: form.isbn.trim(),
      category: form.category,
      total_copies: Number(form.total_copies),
      price: Number(form.price),
    };

    try {
      if (isEditing) await api.put(`/books/${book.id}`, payload);
      else await api.post("/books", payload);
      setIsSubmitting(false);
      await onSaved(isEditing ? "Book details updated." : "Book added to the catalog.");
    } catch (error) {
      setErrorMessage(error.response?.data?.detail || "Could not save this book.");
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      title={isEditing ? "Edit book details" : "Add a book"}
      description={isEditing ? "Keep the catalog information up to date." : "Add a new title to your library catalog."}
      onClose={onClose}
    >
      <form className="book-editor-form" onSubmit={handleSubmit}>
        <div className="editor-icon-row">
          <span className="report-icon report-icon-indigo">
            {isEditing ? <Save size={20} /> : <BookPlus size={20} />}
          </span>
          <span>{isEditing ? "Catalog details" : "New catalog entry"}</span>
        </div>
        <div className="editor-fields">
          <label className="field-control">
            Book title
            <input name="title" value={form.title} onChange={updateField} required autoFocus />
          </label>
          <label className="field-control">
            Author
            <input name="author" value={form.author} onChange={updateField} required />
          </label>
          <div className="editor-field-row">
            <label className="field-control">
              ISBN
              <input name="isbn" value={form.isbn} onChange={updateField} required />
            </label>
            <label className="field-control">
              Category
              <select name="category" value={form.category} onChange={updateField}>
                {[...new Set([form.category, ...categories])].map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="field-control">
            Total copies
            <input
              name="total_copies"
              type="number"
              min={Math.max(1, borrowedCount)}
              value={form.total_copies}
              onChange={updateField}
              required
            />
            {isEditing && <span className="field-hint">{borrowedCount} currently borrowed</span>}
          </label>
          <label className="field-control">
            Selling price (INR)
            <input
              name="price"
              type="number"
              min="0.01"
              step="0.01"
              value={form.price}
              onChange={updateField}
              required
            />
            <span className="field-hint">
              Set the retail price students pay when purchasing this title.
            </span>
          </label>
        </div>
        {errorMessage && <p className="form-message" role="alert">{errorMessage}</p>}
        <div className="modal-actions">
          <button className="button button-secondary" type="button" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </button>
          <button className="button button-primary" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : isEditing ? "Save changes" : "Add book"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default AddBookForm;
