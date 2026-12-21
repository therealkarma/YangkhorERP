// src/components/DepartmentDropdown.jsx
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_ORIGIN } from '../config';

const DepartmentDropdown = ({ onSelect }) => {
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

  if (loading) return <div style={{ padding: '10px', color: '#fff' }}>Loading...</div>;

  return (
    <div>
      {departments.map(dept => (
        <button 
          key={dept.id} 
          className="hro-dept-item"
          onClick={() => onSelect(dept.id)}
        >
          {dept.name}
        </button>
      ))}
    </div>
  );
};

export default DepartmentDropdown;