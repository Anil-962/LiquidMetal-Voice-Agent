
import React, { useState } from 'react';
import { AuthService } from '../../services/api';
import { User } from '../../types';

interface LoginPageProps {
  onLoginSuccess: (user: User) => void;
}

const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      // Mock login
      const user = await AuthService.login(email);
      onLoginSuccess(user);
    } catch (err) {
      alert('Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-screen w-full items-center justify-center bg-liquid-bg relative overflow-hidden">
      {/* Background Decor */}
      <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] bg-blue-600/20 rounded-full blur-[120px]"></div>
      <div className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] bg-purple-600/20 rounded-full blur-[120px]"></div>

      <div className="z-10 w-full max-w-md p-8 bg-gray-900/50 backdrop-blur-xl border border-gray-800 rounded-2xl shadow-2xl">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-liquid-accent to-blue-500 mb-2">
            LiquidMetal
          </h1>
          <p className="text-gray-400 text-sm">Raindrop Access Terminal</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">Identify</label>
            <input
              type="email"
              required
              placeholder="agent@raindrop.io"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-black/40 border border-gray-700 rounded-lg px-4 py-3 text-white focus:border-liquid-accent focus:ring-1 focus:ring-liquid-accent outline-none transition-all"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-liquid-accent hover:bg-cyan-400 text-liquid-bg font-bold rounded-lg transition-all shadow-lg shadow-cyan-900/20 disabled:opacity-50"
          >
            {loading ? 'Authenticating...' : 'Initialize Session'}
          </button>
        </form>

        <div className="mt-6 text-center text-xs text-gray-600">
          <p>Secure Uplink v1.0.1</p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
