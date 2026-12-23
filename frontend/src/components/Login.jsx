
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
    <form onSubmit={onLogin}>
      <h5 className="mb-3">Login</h5>

      <div className="mb-3">
        <label className="form-label">Username</label>
        <input
          type="text"
          className="form-control"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          placeholder="Enter username"
          required
        />
      </div>

      <div className="mb-3">
        <label className="form-label">Password</label>
        <input
          type="password"
          className="form-control"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Enter password"
          required
        />
      </div>

      <button
        type="submit"
        className="btn btn-primary w-100"
        disabled={loading}
      >
        {loading ? "Logging in..." : "Login"}
      </button>

      <p className="text-center mt-3 mb-0">
        Don't have an account?{" "}
        <button
          type="button"
          className="btn btn-link p-0"
          onClick={onShowRegister}
        >
          Register
        </button>
      </p>
    </form>
  );
}
