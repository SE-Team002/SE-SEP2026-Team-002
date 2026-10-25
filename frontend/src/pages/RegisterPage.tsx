import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { GraduationCap, Eye, EyeOff } from 'lucide-react';

export default function RegisterPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'student' as 'student' | 'mentor' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(form.email, form.password);
      navigate('/');
    } catch {
      setError('Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-white text-black flex items-center justify-center px-4 py-8 relative">
      <div className="w-full max-w-md relative">
        <div className="flex flex-col items-center mb-8">
          <div className="float-anim flex items-center justify-center w-16 h-16 rounded-3xl bg-black text-white font-bold mb-4 shadow-md">
            <GraduationCap size={32} />
          </div>
          <h1 className="text-3xl font-extrabold text-black tracking-tight">Join MentorLink</h1>
          <p className="text-zinc-600 mt-1 text-sm font-medium">
            IITM BS Mentoring & Career Support Platform
          </p>
        </div>

        <div className="card p-8 bg-white border border-zinc-200 shadow-sm rounded-3xl">
          <h2 className="text-xl font-bold text-black mb-6">Create Account</h2>

          {error && (
            <div className="mb-5 rounded-2xl p-3.5 text-xs font-medium bg-zinc-100 border border-zinc-300 text-black">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Full Name</label>
              <input
                id="name"
                name="name"
                type="text"
                required
                value={form.name}
                onChange={handleChange}
                className="input"
                placeholder="Priya Sharma"
              />
            </div>

            <div>
              <label className="label">Institutional Email</label>
              <input
                id="email"
                name="email"
                type="email"
                required
                value={form.email}
                onChange={handleChange}
                className="input"
                placeholder="you@ds.study.iitm.ac.in"
              />
            </div>

            <div>
              <label className="label">Password</label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={form.password}
                  onChange={handleChange}
                  className="input pr-10"
                  placeholder="Min. 8 characters"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-black transition-colors"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label className="label">Registering As</label>
              <select id="role" name="role" value={form.role} onChange={handleChange} className="input">
                <option value="student">Student (IITM BS Degree)</option>
                <option value="mentor">Alumni Mentor</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-3 text-base mt-2"
            >
              {loading ? 'Creating account…' : 'Create Account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-zinc-500">
            Already registered?{' '}
            <Link
              to="/login"
              className="font-semibold text-black underline hover:text-zinc-700 transition-colors"
            >
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
