import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ImagePlus,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import "./styles.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const emptyForm = { title: "", description: "", image: null };

function App() {
  const [token, setToken] = useState(() => localStorage.getItem("chemfixAdminToken") || "");
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const authHeaders = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);

  async function request(path, options = {}) {
    const response = await fetch(`${API_URL}${path}`, options);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || "Request failed");
    return data;
  }

  async function loadProducts() {
    setLoading(true);
    setMessage("");
    try {
      setProducts(await request("/products"));
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (token) loadProducts();
  }, [token]);

  async function login(email, password) {
    setLoading(true);
    setMessage("");
    try {
      const data = await request("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      localStorage.setItem("chemfixAdminToken", data.token);
      setToken(data.token);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    localStorage.removeItem("chemfixAdminToken");
    setToken("");
    setProducts([]);
    setEditing(null);
    setForm(emptyForm);
  }

  function startEdit(product) {
    setEditing(product);
    setForm({ title: product.title, description: product.description, image: null });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditing(null);
    setForm(emptyForm);
  }

  async function saveProduct(event) {
    event.preventDefault();
    setLoading(true);
    setMessage("");

    const body = new FormData();
    body.append("title", form.title);
    body.append("description", form.description);
    if (form.image) body.append("image", form.image);

    try {
      if (editing) {
        await request(`/products/${editing.id}`, {
          method: "PUT",
          headers: authHeaders,
          body,
        });
        setMessage("Product updated.");
      } else {
        await request("/products", {
          method: "POST",
          headers: authHeaders,
          body,
        });
        setMessage("Product uploaded.");
      }
      setForm(emptyForm);
      setEditing(null);
      await loadProducts();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function deleteProduct(product) {
    const confirmed = window.confirm(`Delete "${product.title}"?`);
    if (!confirmed) return;

    setLoading(true);
    setMessage("");
    try {
      await request(`/products/${product.id}`, {
        method: "DELETE",
        headers: authHeaders,
      });
      setMessage("Product deleted.");
      await loadProducts();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return <LoginScreen loading={loading} message={message} onLogin={login} />;
  }

  return (
    <main className="admin-shell">
      <header className="topbar">
        <div>
          <span className="eyebrow">CHEMfix Admin</span>
          <h1>Product manager</h1>
        </div>
        <div className="topbar-actions">
          <button className="icon-button" onClick={loadProducts} disabled={loading} title="Refresh products">
            <RefreshCw size={18} />
          </button>
          <button className="text-button" onClick={logout}>
            <LogOut size={17} />
            Logout
          </button>
        </div>
      </header>

      {message && <p className="notice">{message}</p>}

      <section className="editor-panel">
        <div className="panel-copy">
          <span className="eyebrow">{editing ? "Update product" : "Upload product"}</span>
          <h2>{editing ? editing.title : "Add a product to the website"}</h2>
          <p>Use the same title, description and image style as the public product section.</p>
        </div>

        <form className="product-form" onSubmit={saveProduct}>
          <label>
            Product title
            <input
              value={form.title}
              maxLength={120}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
              required
              placeholder="Waterproofing"
            />
          </label>
          <label>
            Description
            <textarea
              value={form.description}
              maxLength={600}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              required
              placeholder="Describe the product system and application."
            />
          </label>
          <label className="file-field">
            <ImagePlus size={20} />
            <span>{form.image ? form.image.name : editing ? "Replace image" : "Upload product image"}</span>
            <input
              type="file"
              accept="image/*"
              onChange={(event) => setForm({ ...form, image: event.target.files?.[0] || null })}
              required={!editing}
            />
          </label>
          <div className="form-actions">
            {editing && (
              <button type="button" className="ghost-button" onClick={cancelEdit}>
                <X size={17} />
                Cancel
              </button>
            )}
            <button className="primary-button" disabled={loading}>
              {editing ? <Save size={17} /> : <Plus size={17} />}
              {editing ? "Save changes" : "Upload product"}
            </button>
          </div>
        </form>
      </section>

      <section className="products-grid" aria-busy={loading}>
        {products.map((product, index) => (
          <article className="product-card" key={product.id}>
            <div className="image-wrap">
              <img src={product.imageUrl} alt={product.title} />
              <span>{String(index + 1).padStart(2, "0")}</span>
            </div>
            <div className="card-body">
              <h3>{product.title}</h3>
              <p>{product.description}</p>
              <div className="card-actions">
                <button onClick={() => startEdit(product)}>
                  <Pencil size={16} />
                  Edit
                </button>
                <button className="danger" onClick={() => deleteProduct(product)}>
                  <Trash2 size={16} />
                  Delete
                </button>
              </div>
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}

function LoginScreen({ loading, message, onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  function submit(event) {
    event.preventDefault();
    onLogin(email, password);
  }

  return (
    <main className="login-screen">
      <form className="login-card" onSubmit={submit}>
        <span className="eyebrow">CHEMfix Admin</span>
        <h1>Sign in</h1>
        <label>
          Email
          <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" required />
        </label>
        <label>
          Password
          <input value={password} onChange={(event) => setPassword(event.target.value)} type="password" required />
        </label>
        {message && <p className="notice error">{message}</p>}
        <button className="primary-button" disabled={loading}>
          Login
        </button>
      </form>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
