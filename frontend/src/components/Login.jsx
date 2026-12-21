import { appAlert } from './AppDialog';
import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API_ORIGIN } from '../config';

const Login = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const selectedRole = location.state?.role || 'DEVELOPER';
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  
  // QR Code States
  const [showQR, setShowQR] = useState(false);
  const [qrCode, setQrCode] = useState('');
  const [qrLoading, setQrLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await axios.post(`${API_ORIGIN}/api/login/`, {
        username, password, role: selectedRole
      });
      localStorage.setItem('access_token', response.data.access);
      localStorage.setItem('user_role', response.data.role);
      localStorage.setItem('user_gender', response.data.gender);
      navigate('/dashboard'); 
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  const fetchQRCode = async () => {
    setQrLoading(true);
    try {
      // No auth header needed because backend is AllowAny
      const res = await axios.get(`${API_ORIGIN}/api/attendance/generate-qr/`);
      setQrCode(res.data.qr_code);
      setShowQR(true);
    } catch (err) {
      appAlert({ tone: 'error', title: 'QR code unavailable', message: 'The attendance QR code could not be loaded. Please try again.' });
    } finally {
      setQrLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f0f2f5' }}>
      <div style={{ backgroundColor: 'white', padding: '40px', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', width: '100%', maxWidth: '400px', position: 'relative' }}>
        
        {/* QR Code Button (Top Right) */}
        <button 
          onClick={fetchQRCode}
          style={{ position: 'absolute', top: '10px', right: '10px', background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', title: 'Attendance Check-In QR' }}
        >
          📱
        </button>

        <h2 style={{ marginBottom: '20px', color: '#333', textAlign: 'center' }}>Login as {selectedRole.replace('_', ' ')}</h2>
        <form onSubmit={handleLogin}>
          <input type="text" placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} style={{ width: '100%', padding: '12px', marginBottom: '15px', border: '1px solid #ddd', borderRadius: '6px' }} required />
          <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} style={{ width: '100%', padding: '12px', marginBottom: '15px', border: '1px solid #ddd', borderRadius: '6px' }} required />
          
          {error && <p style={{ color: 'red', marginBottom: '15px', fontSize: '14px', textAlign: 'center' }}>{error}</p>}
          
          <button type="submit" style={{ width: '100%', padding: '12px', backgroundColor: '#1890ff', color: 'white', border: 'none', borderRadius: '6px', fontSize: '16px', cursor: 'pointer' }} disabled={loading}>
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>
        
        <button onClick={() => navigate('/')} style={{ width: '100%', padding: '12px', marginTop: '15px', backgroundColor: 'transparent', color: '#666', border: '1px solid #ddd', borderRadius: '6px', cursor: 'pointer' }}>
          Back to Home
        </button>
      </div>

      {/* QR Code Modal */}
      {showQR && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: 'white', padding: '30px', borderRadius: '12px', textAlign: 'center', maxWidth: '90%' }}>
            <h3 style={{ marginTop: 0 }}>Scan to Mark Attendance</h3>
            {qrLoading ? <p>Loading...</p> : (
              <img src={qrCode} alt="QR Code" style={{ width: '250px', height: '250px', marginBottom: '15px' }} />
            )}
            <p style={{ fontSize: '14px', color: '#666' }}>Enter your Name & Email after scanning</p>
            <button onClick={() => setShowQR(false)} style={{ padding: '8px 20px', backgroundColor: '#ff4d4f', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Login;