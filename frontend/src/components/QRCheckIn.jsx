// import React, { useState, useEffect } from 'react';
// import axios from 'axios';
// import { useSearchParams, useNavigate } from 'react-router-dom';
// import { v4 as uuidv4 } from 'uuid'; // Make sure to run: npm install uuid

// const QRCheckIn = () => {
//   const [searchParams] = useSearchParams();
//   const navigate = useNavigate();
  
//   // Get the unique token from the URL (e.g., /checkin?token=123-abc-456)
//   const token = searchParams.get('token');
  
//   const [deviceId, setDeviceId] = useState('');
//   const [message, setMessage] = useState('');
//   const [loading, setLoading] = useState(false);
//   const [scanCount, setScanCount] = useState(0);

//   useEffect(() => {
//     // 1. Get or Create a unique Device ID for this phone/laptop
//     let id = localStorage.getItem('device_id');
//     if (!id) {
//       id = uuidv4();
//       localStorage.setItem('device_id', id);
//     }
//     setDeviceId(id);

//     // 2. Check how many times this device has checked in TODAY
//     const today = new Date().toISOString().split('T')[0];
//     const savedCount = localStorage.getItem(`scan_count_${today}`);
//     if (savedCount) {
//       setScanCount(parseInt(savedCount));
//     }
//   }, []);

//   // Inside src/components/QRCheckIn.jsx -> handleCheckIn function

// const handleCheckIn = async (e) => {
//   e.preventDefault();
  
//       if (!token) {
//         setMessage({ type: 'error', text: 'Invalid QR Code. Please scan from Admin Dashboard.' });
//         return;
//       }

//       setLoading(true);
//       setMessage('');

//       try {
//         const res = await axios.post('http://127.0.0.1:8000/api/attendance/validate-checkin/', {
//           token: token,
//           device_id: deviceId
//         });
        
//         // Display specific messages for Check-In vs Check-Out
//         if (res.data.action === 'CHECK_IN') {
//           setMessage({ type: 'success', text: `✅ ${res.data.message}` });
//         } else if (res.data.action === 'CHECK_OUT') {
//           setMessage({ type: 'success', text: `👋 ${res.data.message}` });
//         } else {
//           setMessage({ type: 'success', text: res.data.message });
//         }
        
//       } catch (err) {
//         setMessage({ type: 'error', text: err.response?.data?.error || 'Check-in failed' });
//       } finally {
//         setLoading(false);
//       }
//     };
      
//       setMessage({ type: 'success', text: res.data.message });
      
//       // Update Scan Count in LocalStorage
//       const today = new Date().toISOString().split('T')[0];
//       const newCount = scanCount + 1;
//       localStorage.setItem(`scan_count_${today}`, newCount);
//       setScanCount(newCount);
      
//     } catch (err) {
//       setMessage({ type: 'error', text: err.response?.data?.error || 'Check-in failed' });
//     } finally {
//       setLoading(false);
//     }
//   };

//   // If no token is present in URL, show error
//   if (!token) {
//     return (
//       <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f0f2f5' }}>
//         <div style={{ backgroundColor: 'white', padding: '40px', borderRadius: '12px', textAlign: 'center', maxWidth: '400px' }}>
//           <h2 style={{ color: '#ff4d4f' }}>Invalid Link</h2>
//           <p>Please scan your personal QR code from the Admin Attendance Dashboard.</p>
//           <button onClick={() => navigate('/')} style={{ marginTop: '20px', padding: '10px 20px', backgroundColor: '#1890ff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Back to Home</button>
//         </div>
//       </div>
//     );
//   }

//   return (
//     <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f0f2f5' }}>
//       <div style={{ backgroundColor: 'white', padding: '40px', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', width: '100%', maxWidth: '400px' }}>
//         <h2 style={{ textAlign: 'center', marginBottom: '10px' }}>Daily Check-In</h2>
//         <p style={{ textAlign: 'center', color: '#666', fontSize: '14px', marginBottom: '20px' }}>Scans remaining today: <strong>{2 - scanCount}</strong></p>
        
//         {message && (
//           <div style={{ 
//             padding: '10px', 
//             marginBottom: '15px', 
//             borderRadius: '4px', 
//             backgroundColor: message.type === 'success' ? '#f6ffed' : '#fff1f0',
//             color: message.type === 'success' ? '#52c41a' : '#ff4d4f',
//             border: `1px solid ${message.type === 'success' ? '#b7eb8f' : '#ffa39e'}`
//           }}>
//             {message.text}
//           </div>
//         )}

//         <form onSubmit={handleCheckIn}>
//           <button 
//             type="submit" 
//             disabled={loading || scanCount >= 2} 
//             style={{ 
//               width: '100%', 
//               padding: '12px', 
//               backgroundColor: (loading || scanCount >= 2) ? '#ccc' : '#1890ff', 
//               color: 'white', 
//               border: 'none', 
//               borderRadius: '6px', 
//               fontSize: '16px', 
//               cursor: 'pointer',
//               fontWeight: 'bold'
//             }}
//           >
//             {loading ? 'Checking In...' : (scanCount >= 2 ? 'Limit Reached' : 'Confirm Check In')}
//           </button>
//         </form>
        
//         <div style={{ textAlign: 'center', marginTop: '20px' }}>
//            <button onClick={() => navigate('/')} style={{ background: 'none', border: 'none', color: '#666', cursor: 'pointer', textDecoration: 'underline' }}>Back to Home</button>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default QRCheckIn;

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid'; // Make sure to run: npm install uuid

const QRCheckIn = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  
  // Get the unique token from the URL (e.g., /checkin?token=123-abc-456)
  const token = searchParams.get('token');
  
  const [deviceId, setDeviceId] = useState('');
  const [message, setMessage] = useState(null); // null, or { type: 'success'|'error', text: '...' }
  const [loading, setLoading] = useState(false);
  const [scanCount, setScanCount] = useState(0);

  useEffect(() => {
    // 1. Get or Create a unique Device ID for this phone/laptop
    let id = localStorage.getItem('device_id');
    if (!id) {
      id = uuidv4();
      localStorage.setItem('device_id', id);
    }
    setDeviceId(id);

    // 2. Check how many times this device has checked in TODAY
    const today = new Date().toISOString().split('T')[0];
    const savedCount = localStorage.getItem(`scan_count_${today}`);
    if (savedCount) {
      setScanCount(parseInt(savedCount));
    }
  }, []);

  const handleCheckIn = async (e) => {
    e.preventDefault();
    
    if (!token) {
      setMessage({ type: 'error', text: 'Invalid QR Code. Please scan from Admin Dashboard.' });
      return;
    }

    // Optional: Limit to 2 scans per day (1 In, 1 Out)
    if (scanCount >= 2) {
      setMessage({ type: 'error', text: 'Limit Reached: You have already completed your attendance for today.' });
      return;
    }

    setLoading(true);
    setMessage(null);

    try {
      const res = await axios.post('http://127.0.0.1:8000/api/attendance/validate-checkin/', {
        token: token,
        device_id: deviceId
      });
      
      // Display specific messages for Check-In vs Check-Out
      if (res.data.action === 'CHECK_IN') {
        setMessage({ type: 'success', text: `✅ ${res.data.message}` });
      } else if (res.data.action === 'CHECK_OUT') {
        setMessage({ type: 'success', text: `👋 ${res.data.message}` });
      } else {
        setMessage({ type: 'success', text: res.data.message });
      }
      
      // Update Scan Count in LocalStorage
      const today = new Date().toISOString().split('T')[0];
      const newCount = scanCount + 1;
      localStorage.setItem(`scan_count_${today}`, newCount);
      setScanCount(newCount);
      
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Check-in failed' });
    } finally {
      setLoading(false);
    }
  };

  // If no token is present in URL, show error
  if (!token) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f0f2f5' }}>
        <div style={{ backgroundColor: 'white', padding: '40px', borderRadius: '12px', textAlign: 'center', maxWidth: '400px' }}>
          <h2 style={{ color: '#ff4d4f' }}>Invalid Link</h2>
          <p>Please scan your personal QR code from the Admin Attendance Dashboard.</p>
          <button onClick={() => navigate('/')} style={{ marginTop: '20px', padding: '10px 20px', backgroundColor: '#1890ff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Back to Home</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f0f2f5' }}>
      <div style={{ backgroundColor: 'white', padding: '40px', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', width: '100%', maxWidth: '400px' }}>
        <h2 style={{ textAlign: 'center', marginBottom: '10px' }}>Daily Check-In</h2>
        <p style={{ textAlign: 'center', color: '#666', fontSize: '14px', marginBottom: '20px' }}>
          Scans remaining today: <strong>{2 - scanCount}</strong>
        </p>
        
        {message && (
          <div style={{ 
            padding: '15px', 
            marginBottom: '20px', 
            borderRadius: '8px', 
            backgroundColor: message.type === 'success' ? '#f6ffed' : '#fff1f0',
            color: message.type === 'success' ? '#52c41a' : '#ff4d4f',
            border: `1px solid ${message.type === 'success' ? '#b7eb8f' : '#ffa39e'}`,
            textAlign: 'center',
            fontWeight: 'bold'
          }}>
            {message.text}
          </div>
        )}

        <form onSubmit={handleCheckIn}>
          <button 
            type="submit" 
            disabled={loading || scanCount >= 2} 
            style={{ 
              width: '100%', 
              padding: '15px', 
              backgroundColor: (loading || scanCount >= 2) ? '#ccc' : '#1890ff', 
              color: 'white', 
              border: 'none', 
              borderRadius: '8px', 
              fontSize: '18px', 
              cursor: 'pointer',
              fontWeight: 'bold',
              transition: 'background 0.3s'
            }}
          >
            {loading ? 'Processing...' : (scanCount >= 2 ? 'Completed' : 'Confirm Check In/Out')}
          </button>
        </form>
        
        <div style={{ textAlign: 'center', marginTop: '20px' }}>
           <button onClick={() => navigate('/')} style={{ background: 'none', border: 'none', color: '#666', cursor: 'pointer', textDecoration: 'underline' }}>Back to Home</button>
        </div>
      </div>
    </div>
  );
};

export default QRCheckIn;