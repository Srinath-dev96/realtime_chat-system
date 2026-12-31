const styles = `
@import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap');
.login { min-height: calc(100vh - 56px); box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 28px; padding: 32px 20px; background: #0d1736; font-family: 'Poppins', 'Segoe UI', sans-serif; text-align: left; }
.login * { box-sizing: border-box; font-family: inherit; }
.login-brand { color: white; text-align: center; }
.login-logo { width: 88px; height: 88px; margin: 0 auto 12px; border-radius: 24px; background: #0b66ff; display: grid; place-items: center; font-size: 44px; }
.login .login-brand h1 { font-size: 48px; font-weight: 700; margin: 0 0 4px; color: white; }
.login .login-brand p { font-size: 20px; margin: 0; color: #c9d6ff; }
.login-card { width: 100%; max-width: 460px; background: white; border-radius: 18px; padding: 36px; color: #0f1c3f; }
.login .login-card h2 { font-size: 34px; font-weight: 600; margin: 0 0 6px; color: #0f1c3f; text-align: center; }
.login .login-card > p { font-size: 17px; margin: 0; color: #4a5568; text-align: center; }
.login-card label { display: block; font-size: 18px; font-weight: 500; margin-top: 18px; }
.login-card input { display: block; width: 100%; margin-top: 6px; padding: 14px 16px; font-size: 18px; border: 1.5px solid #d5ddef; border-radius: 12px; background: white; color: #0f1c3f; }
.login-card input:focus { outline: 3px solid #9bc0ff; border-color: #0b66ff; }
.login-main { width: 100%; margin-top: 22px; padding: 15px; font-size: 20px; font-weight: 600; border: 0; border-radius: 12px; background: #0b66ff; color: white; cursor: pointer; }
.login-main:disabled { opacity: 0.6; }
.login-main.preview { background: #64748b; margin-top: 12px; }
.login .login-card > p.login-switch { margin-top: 20px; }
.login-switch button { border: 0; background: none; color: #0b66ff; font-weight: 600; font-size: inherit; cursor: pointer; }
`;
export default function Login({
  username,
  setUsername,
  password,
  setPassword,
  onLogin,
  loading,
  onShowRegister,
}) {
  return (
    <main className="login">
      <style>{styles}</style>

      <section className="login-brand">
        <div className="login-logo">💬</div>
        <h1>Connectly</h1>
        <p>Stay connected. Chat in real time.</p>
      </section>

      <div className="login-card">
        <h2>Welcome back!</h2>
        <p>Sign in to continue your conversations.</p>

        <form onSubmit={onLogin}>
          <label>
            Username
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter your username"
              autoComplete="username"
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
            />
          </label>

          <button
            type="submit"
            className="login-main"
            disabled={loading}
          >
            {loading ? "Logging in..." : "Sign In"}
          </button>
        </form>

        <p className="login-switch">
          Don't have an account?{" "}
          <button type="button" onClick={onShowRegister}>
            Register
          </button>
        </p>
      </div>
    </main>
  );
}