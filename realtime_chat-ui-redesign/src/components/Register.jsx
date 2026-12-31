import { useState } from "react";

const styles = `
@import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@1,500&family=Poppins:wght@400;500;600;700&display=swap');

.reg { min-height: calc(100vh - 68px); box-sizing: border-box; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 64px; padding: 32px 20px; background: linear-gradient(180deg, #1d1220 0%, #171b5c 55%, #2a4f8f 100%); font-family: 'Poppins', 'Segoe UI', sans-serif; }
.reg * { box-sizing: border-box; }
.reg input, .reg button { font-family: inherit; }
.reg-brand { color: white; text-align: center; width: 100%; max-width: 480px; }
.reg-logo { width: 96px; height: 96px; margin: 0 auto 16px; border-radius: 24px; background: #1797db; color: white; display: grid; place-items: center; font-size: 50px; font-weight: 700; }
.reg .reg-brand h1 { font-family: 'Poppins', sans-serif; font-size: 54px; font-weight: 700; margin: 0 0 12px; color: white; }
.reg-brand blockquote { margin: 0; font: italic 500 30px/1.4 'Playfair Display', Georgia, serif; color: #e3ecff; }
.reg-art { display: block; width: 100%; max-width: 420px; margin: 24px auto 0; }
.reg-card { width: 100%; max-width: 480px; background: white; border-radius: 18px; padding: 36px; color: #14213d; text-align: left; }
.reg .reg-card h2 { font-family: 'Poppins', sans-serif; font-size: 34px; font-weight: 600; margin: 0 0 6px; color: #14213d; }
.reg-card > p { font-size: 18px; color: #4a5568; margin: 0 0 24px; }
.reg-card label { display: block; font-size: 18px; font-weight: 500; margin-bottom: 16px; }
.reg-card input { display: block; width: 100%; margin-top: 6px; padding: 14px 16px; font-size: 18px; border: 1.5px solid #b8c2d1; border-radius: 10px; background: white; color: #14213d; }
.reg-card input:focus { outline: 3px solid #9bd3f5; border-color: #1797db; }
.reg-card button.reg-submit { width: 100%; padding: 15px; margin-top: 6px; font-size: 20px; font-weight: 600; color: white; background: #0b76b0; border: 0; border-radius: 10px; cursor: pointer; }
.reg-card button:disabled { opacity: 0.6; }
.reg-error { color: #b00020; font-size: 16px; margin-bottom: 12px; }
.reg-card > .reg-foot { text-align: center; margin: 20px 0 0; font-size: 17px; }
.reg-foot button { border: 0; background: none; color: #0b76b0; font-weight: 600; cursor: pointer; font-size: inherit; }
`;
const fields = [
  { name: "username", label: "Username", type: "text", hint: "Choose a username", auto: "username" },
  { name: "email", label: "Email", type: "email", hint: "Enter your email", auto: "email" },
  { name: "password", label: "Password", type: "password", hint: "At least 8 characters", auto: "new-password" },
  { name: "password2", label: "Confirm password", type: "password", hint: "Type your password again", auto: "new-password" },
];

export default function Register({ onRegister, loading, onShowLogin }) {
  const [form, setForm] = useState({ username: "", email: "", password: "", password2: "" });
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (form.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }
    if (form.password !== form.password2) {
      setError("Passwords do not match.");
      return;
    }
    if (!onRegister) {
      setError("Registration isn't connected to the server yet.");
      return;
    }

    try {
      await onRegister(form);
    } catch (err) {
      setError(err.message || "Couldn't create your account. Try again.");
    }
  };

  return (
    <main className="reg">
      <style>{styles}</style>

      <section className="reg-brand">
        <div className="reg-logo">C</div>
        <h1>Connectly</h1>
        <blockquote>“Every friend was once a stranger.”</blockquote>

        <svg viewBox="0 0 400 220" className="reg-art" role="img" aria-label="Two strangers chatting">
          <path d="M90 150 Q200 70 310 150" fill="none" stroke="#9bd3f5" strokeWidth="3" strokeDasharray="8 8" />

          <circle cx="80" cy="135" r="26" fill="#ffd2a8" />
          <path d="M35 215 Q35 165 80 165 Q125 165 125 215Z" fill="#1797db" />

          <circle cx="320" cy="135" r="26" fill="#e8b48c" />
          <path d="M275 215 Q275 165 320 165 Q365 165 365 215Z" fill="#f2789f" />

          <rect x="55" y="35" width="100" height="48" rx="16" fill="white" />
          <path d="M80 80 L80 100 L102 80Z" fill="white" />
          <text x="105" y="66" textAnchor="middle" fontSize="20" fill="#14213d">Hi! 👋</text>

          <rect x="245" y="35" width="100" height="48" rx="16" fill="#9bd3f5" />
          <path d="M320 80 L320 100 L298 80Z" fill="#9bd3f5" />
          <text x="295" y="66" textAnchor="middle" fontSize="20" fill="#14213d">Hello!</text>
        </svg>
      </section>

      <form className="reg-card" onSubmit={handleSubmit}>
        <h2>Create your account</h2>
        <p>Join and start chatting in real time.</p>

        {fields.map((f) => (
          <label key={f.name}>
            {f.label}
            <input
              type={f.type}
              placeholder={f.hint}
              autoComplete={f.auto}
              value={form[f.name]}
              onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
              required
            />
          </label>
        ))}

        {error && <div className="reg-error" role="alert">{error}</div>}

        <button type="submit" className="reg-submit" disabled={loading}>
          {loading ? "Creating account..." : "Create account"}
        </button>

        <p className="reg-foot">
          Already have an account?{" "}
          <button type="button" onClick={onShowLogin}>Sign in</button>
        </p>
      </form>
    </main>
  );
}