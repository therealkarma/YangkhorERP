// src/components/DepartmentList.jsx
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_ORIGIN } from '../config';

const DepartmentList = () => {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDepts = async () => {
      try {
        const token = localStorage.getItem('access_token');
        const res = await axios.get(`${API_ORIGIN}/api/employees/departments/`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setDepartments(res.data);
      } catch (err) {
        console.error("Failed to fetch departments", err);
      } finally {
        setLoading(false);
      }
    };
    fetchDepts();
  }, []);

  if (loading) return <div className="hro-loading">Loading Departments...</div>;

  return (
    <div className="hro-panel">
      <h2>Departments</h2>
      <p className="hro-panel-sub">Manage organizational departments</p>
      <div style={{ marginTop: '20px' }}>
        {departments.length === 0 ? (
          <p>No departments found.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {departments.map(dept => (
              <li key={dept.id} style={{ padding: '10px', borderBottom: '1px solid #eee' }}>
                {dept.name}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default DepartmentList;