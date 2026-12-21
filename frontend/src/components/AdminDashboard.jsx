import React from 'react';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area
} from 'recharts';
import {
  Users, CheckCircle, Plane, UserX, Clock, LogOut,
  FileText, CheckSquare, XCircle, Calendar, Briefcase,
  MapPin, Genderless, AlertCircle, ArrowRight
} from 'lucide-react';

// --- MOCK DATA ---

const attendanceTrendData = [
  { date: '14 May', rate: 90.1 },
  { date: '15 May', rate: 91.2 },
  { date: '16 May', rate: 92.5 },
  { date: '17 May', rate: 93.6 },
  { date: '18 May', rate: 91.8 },
  { date: '19 May', rate: 92.4 },
  { date: '20 May', rate: 92.35 },
];

const deptAttendanceData = [
  { name: 'ICT Division', present: 200, absent: 10, leave: 5 },
  { name: 'Finance', present: 130, absent: 5, leave: 3 },
  { name: 'HR Division', present: 90, absent: 4, leave: 2 },
  { name: 'Operations', present: 210, absent: 12, leave: 8 },
  { name: 'Admin', present: 70, absent: 2, leave: 1 },
  { name: 'Procurement', present: 55, absent: 3, leave: 2 },
];

const absenceReasonData = [
  { name: 'Sick Leave', value: 45.24, color: '#3b82f6' },
  { name: 'Personal', value: 28.57, color: '#10b981' },
  { name: 'Unapproved', value: 14.29, color: '#f59e0b' },
  { name: 'Official Duty', value: 7.14, color: '#8b5cf6' },
  { name: 'Others', value: 4.76, color: '#ef4444' },
];

const leaveTypeData = [
  { name: 'Annual Leave', value: 850, color: '#3b82f6' },
  { name: 'Casual Leave', value: 420, color: '#10b981' },
  { name: 'Sick Leave', value: 310, color: '#f59e0b' },
  { name: 'Maternity', value: 180, color: '#ec4899' },
  { name: 'Others', value: 110, color: '#6b7280' },
];

const topOverdueTasks = [
  { task: 'System Testing', project: 'HRMS Upgrade', due: '10 May 2025', assigned: 'Tashi D.', days: 10 },
  { task: 'User Acceptance Test', project: 'Payroll System', due: '12 May 2025', assigned: 'Pema L.', days: 8 },
  { task: 'Data Migration', project: 'Legacy Archive', due: '08 May 2025', assigned: 'Sonam D.', days: 12 },
  { task: 'Report Development', project: 'BI Analytics', due: '15 May 2025', assigned: 'Ugyen D.', days: 5 },
  { task: 'UI Enhancement', project: 'Employee Portal', due: '14 May 2025', assigned: 'Nima T.', days: 6 },
];

const AdminDashboard = () => {
  return (
    <div style={styles.container}>
      {/* HEADER */}
      <header style={styles.header}>
        <div>
          <h1 style={styles.title}>Executive HR Dashboard</h1>
          <p style={styles.subtitle}>Yang Khor Human Resource Office • Data refreshed: 20 May 2025</p>
        </div>
        <button style={styles.refreshBtn}>↻ Refresh Data</button>
      </header>

      {/* SECTION 1: ATTENDANCE SUMMARY */}
      <section style={styles.section}>
        <h2 style={styles.sectionTitle}>Attendance Summary</h2>
        {/* Top Stats Cards */}
        <div style={styles.statsGrid}>
          <StatCard icon={<Users size={24} />} title="Total Employees" value="1,256" sub="100% of total" color="#3b82f6" />
          <StatCard icon={<CheckCircle size={24} />} title="Present Today" value="1,132" sub="90.13% of total" color="#10b981" />
          <StatCard icon={<Plane size={24} />} title="On Leave Today" value="62" sub="4.94% of total" color="#f59e0b" />
          <StatCard icon={<UserX size={24} />} title="Absent Today" value="62" sub="4.94% of total" color="#ef4444" />
          <StatCard icon={<Clock size={24} />} title="Late Arrivals" value="28" sub="2.23% of total" color="#8b5cf6" />
          <StatCard icon={<LogOut size={24} />} title="Early Departures" value="16" sub="1.27% of total" color="#06b6d4" />
          {/* Attendance Rate Circle */}
          <div style={{...styles.statCard, borderColor: '#3b82f6'}}>
            <div style={styles.circleChartContainer}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={[{ name: 'Rate', value: 92.35 }, { name: 'Rest', value: 7.65 }]}
                    innerRadius={60} outerRadius={80} startAngle={90} endAngle={-270}
                    dataKey="value" stroke="none"
                  >
                    <Cell fill="#3b82f6" />
                    <Cell fill="#e5e7eb" />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div style={styles.circleCenter}>
                <span style={styles.circleValue}>92.35%</span>
                <span style={styles.circleLabel}>Attendance Rate (MTD)</span>
                <span style={{color: '#10b981', fontSize: '10px'}}>↑ 3.45% vs Apr</span>
              </div>
            </div>
          </div>
        </div>

        {/* Charts Row 1 */}
        <div style={styles.chartsRow}>
          <div style={styles.chartBox}>
            <h3 style={styles.chartTitle}>Attendance Trend (%)</h3>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={attendanceTrendData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tick={{fontSize: 12}} />
                <YAxis domain={[80, 100]} tick={{fontSize: 12}} />
                <Tooltip />
                <Line type="monotone" dataKey="rate" stroke="#3b82f6" strokeWidth={2} dot={{r: 4}} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div style={styles.chartBox}>
            <h3 style={styles.chartTitle}>Attendance by Department</h3>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={deptAttendanceData} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} />
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" width={100} tick={{fontSize: 11}} />
                <Tooltip cursor={{fill: 'transparent'}} />
                <Legend iconSize={10} wrapperStyle={{fontSize: '11px'}} />
                <Bar dataKey="present" stackId="a" fill="#10b981" name="Present" radius={[0, 4, 4, 0]} barSize={20} />
                <Bar dataKey="absent" stackId="a" fill="#ef4444" name="Absent" radius={[0, 4, 4, 0]} barSize={20} />
                <Bar dataKey="leave" stackId="a" fill="#f59e0b" name="On Leave" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div style={styles.chartBox}>
            <h3 style={styles.chartTitle}>Absence Overview</h3>
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-around', height: '100%'}}>
              <ResponsiveContainer width="50%" height={200}>
                <PieChart>
                  <Pie data={[{value: 95.06}, {value: 4.94}]} innerRadius={60} outerRadius={80} startAngle={90} endAngle={-270} dataKey="value" stroke="none">
                    <Cell fill="#e5e7eb" />
                    <Cell fill="#ef4444" />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div style={{textAlign: 'center'}}>
                <div style={{fontSize: '24px', fontWeight: 'bold', color: '#ef4444'}}>4.94%</div>
                <div style={{fontSize: '12px', color: '#6b7280'}}>Absenteeism Rate</div>
                <div style={{fontSize: '10px', color: '#10b981'}}>↓ 0.65% vs Apr</div>
              </div>
            </div>
            <div style={{marginTop: '10px'}}>
              <h4 style={{fontSize: '12px', marginBottom: '5px'}}>Absence by Reason (MTD)</h4>
              {absenceReasonData.map((item, idx) => (
                <div key={idx} style={{display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '4px'}}>
                  <div style={{display: 'flex', alignItems: 'center'}}>
                    <span style={{width: '8px', height: '8px', borderRadius: '50%', backgroundColor: item.color, marginRight: '6px'}}></span>
                    {item.name}
                  </div>
                  <span>{item.value}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: LEAVE & PROJECTS */}
      <div style={styles.twoColumnGrid}>
        {/* LEAVE MANAGEMENT */}
        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Leave Management</h2>
          <div style={styles.miniStatsGrid}>
            <MiniStat icon={<FileText size={16} />} label="Total Applications" value="128" color="#3b82f6" />
            <MiniStat icon={<CheckSquare size={16} />} label="Approved" value="86" sub="67.19%" color="#10b981" />
            <MiniStat icon={<Calendar size={16} />} label="Pending" value="28" sub="21.88%" color="#f59e0b" />
            <MiniStat icon={<XCircle size={16} />} label="Rejected" value="14" sub="10.94%" color="#ef4444" />
            <MiniStat icon={<Clock size={16} />} label="Avg. Approval Days" value="1.8" color="#8b5cf6" />
          </div>

          <div style={styles.chartsRow}>
            <div style={styles.chartBox}>
                <h3 style={styles.chartTitle}>Leave Types Utilization (MTD)</h3>
                <div style={{display: 'flex', alignItems: 'center'}}>
                  <ResponsiveContainer width="50%" height={200}>
                      <PieChart>
                        <Pie data={leaveTypeData} innerRadius={50} outerRadius={80} dataKey="value" stroke="none">
                          {leaveTypeData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                      </PieChart>
                </ResponsiveContainer>
                  <div style={{flex: 1}}>
                      <div style={{fontSize: '20px', fontWeight: 'bold', textAlign: 'center'}}>1,870</div>
                      <div style={{fontSize: '10px', textAlign: 'center', color: '#666'}}>Total Days</div>
                      {leaveTypeData.map((item, idx) => (
                        <div key={idx} style={{fontSize: '10px', display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #eee', padding: '2px 0'}}>
                            <span style={{color: item.color}}>● {item.name}</span>
                            <span>{item.value} ({((item.value/1870)*100).toFixed(1)}%)</span>
                        </div>
                      ))}
                   </div>
                </div>
             </div>
             
             <div style={styles.chartBox}>
                <h3 style={styles.chartTitle}>Top 5 Leave Balances</h3>
                <table style={styles.simpleTable}>
                   <thead><tr><th>Employee</th><th>Type</th><th>Entitled</th><th>Used</th><th>Balance</th></tr></thead>
                   <tbody>
                      <tr><td>Sonam Dorji</td><td>Annual</td><td>30</td><td>12</td><td style={{color: '#10b981', fontWeight: 'bold'}}>18</td></tr>
                      <tr><td>Ugyen Dorji</td><td>Annual</td><td>30</td><td>15</td><td style={{color: '#10b981', fontWeight: 'bold'}}>15</td></tr>
                      <tr><td>Pema Chamo</td><td>Annual</td><td>30</td><td>5</td><td style={{color: '#10b981', fontWeight: 'bold'}}>25</td></tr>
                      <tr><td>Tashi Wangchuk</td><td>Annual</td><td>30</td><td>24</td><td style={{color: '#ef4444', fontWeight: 'bold'}}>6</td></tr>
                      <tr><td>Jigme Tshering</td><td>Annual</td><td>30</td><td>28</td><td style={{color: '#ef4444', fontWeight: 'bold'}}>2</td></tr>
                   </tbody>
                </table>
             </div>
          </div>
        </section>

        {/* PROJECT MANAGEMENT */}
        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Project Management Overview</h2>
          <div style={styles.miniStatsGrid}>
             <MiniStat icon={<Briefcase size={16} />} label="Total Projects" value="32" color="#3b82f6" />
             <MiniStat icon={<CheckSquare size={16} />} label="Active Projects" value="18" color="#10b981" />
             <MiniStat icon={<CheckCircle size={16} />} label="Completed" value="9" color="#8b5cf6" />
             <MiniStat icon={<AlertCircle size={16} />} label="Overdue Projects" value="5" color="#ef4444" />
          </div>
          
          <div style={styles.miniStatsGrid}>
             <MiniStat icon={<FileText size={16} />} label="Total Tasks" value="256" color="#3b82f6" />
             <MiniStat icon={<CheckSquare size={16} />} label="Completed Tasks" value="158" color="#10b981" />
             <MiniStat icon={<Clock size={16} />} label="In Progress" value="68" color="#f59e0b" />
             <MiniStat icon={<AlertCircle size={16} />} label="Overdue Tasks" value="30" color="#ef4444" />
          </div>

          <div style={styles.chartsRow}>
             <div style={styles.chartBox}>
                <h3 style={styles.chartTitle}>Task Completion Rate</h3>
                <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%'}}>
                   <ResponsiveContainer width={150} height={150}>
                      <PieChart>
                         <Pie data={[{value: 61.72}, {value: 38.28}]} innerRadius={50} outerRadius={70} startAngle={90} endAngle={-270} dataKey="value" stroke="none">
                            <Cell fill="#3b82f6" />
                            <Cell fill="#e5e7eb" />
                         </Pie>
                      </PieChart>
                   </ResponsiveContainer>
                   <div style={{fontSize: '24px', fontWeight: 'bold', marginTop: '-80px', marginBottom: '40px'}}>61.72%</div>
                   <div style={{fontSize: '12px', color: '#10b981'}}>↑ 6.35% vs Last Month</div>
                </div>
             </div>

             <div style={styles.chartBox}>
                <h3 style={styles.chartTitle}>Top 5 Overdue Tasks</h3>
                <div style={{overflowX: 'auto'}}>
                   <table style={styles.simpleTable}>
                      <thead><tr><th>Task</th><th>Project</th><th>Due Date</th><th>Assigned</th><th>Days</th></tr></thead>
                      <tbody>
                         {topOverdueTasks.map((task, idx) => (
                            <tr key={idx}>
                               <td style={{fontSize: '11px'}}>{task.task}</td>
                               <td style={{fontSize: '11px'}}>{task.project}</td>
                               <td style={{fontSize: '11px'}}>{task.due}</td>
                               <td style={{fontSize: '11px'}}>{task.assigned}</td>
                               <td style={{fontSize: '11px', color: '#ef4444', fontWeight: 'bold'}}>{task.days}</td>
                            </tr>
                         ))}
                      </tbody>
                   </table>
                </div>
                <button style={styles.linkBtn}>View all overdue tasks →</button>
             </div>
          </div>
        </section>
      </div>

      {/* SECTION 3: WORKFORCE SUMMARY */}
      <section style={styles.section}>
         <h2 style={styles.sectionTitle}>Workforce Summary</h2>
         <div style={styles.workforceGrid}>
            <div style={styles.chartBox}>
               <h3 style={styles.chartTitle}>Employees by Department</h3>
               <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={[
                     {name: 'Operations', val: 320}, {name: 'ICT', val: 210}, {name: 'Finance', val: 160}, 
                     {name: 'HR', val: 140}, {name: 'Admin', val: 110}, {name: 'Procurement', val: 90}, {name: 'Others', val: 226}
                  ]} layout="vertical">
                     <CartesianGrid strokeDasharray="3 3" vertical={false} />
                     <XAxis type="number" hide />
                     <YAxis dataKey="name" type="category" width={80} tick={{fontSize: 11}} />
                     <Tooltip cursor={{fill: 'transparent'}} />
                     <Bar dataKey="val" fill="#3b82f6" radius={[0, 4, 4, 0]} barSize={20} />
                  </BarChart>
               </ResponsiveContainer>
            </div>

            <div style={styles.chartBox}>
               <h3 style={styles.chartTitle}>Employees by Location</h3>
               <div style={{display: 'flex', alignItems: 'center'}}>
                  <ResponsiveContainer width="50%" height={180}>
                     <PieChart>
                        <Pie data={[
                           {name: 'Head Office', value: 480, color: '#3b82f6'},
                           {name: 'Regional 1', value: 320, color: '#10b981'},
                           {name: 'Regional 2', value: 250, color: '#f59e0b'},
                           {name: 'Regional 3', value: 150, color: '#8b5cf6'},
                           {name: 'Others', value: 56, color: '#6b7280'}
                        ]} innerRadius={40} outerRadius={80} dataKey="value" stroke="none">
                           {[0,1,2,3,4].map(i => <Cell key={i} fill={['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#6b7280'][i]} />)}
                        </Pie>
                     </PieChart>
                  </ResponsiveContainer>
                  <div style={{flex: 1, fontSize: '11px'}}>
                     <div style={{fontWeight: 'bold', fontSize: '16px', marginBottom: '5px'}}>1,256 Total</div>
                     <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '2px'}}><span style={{color: '#3b82f6'}}>● Head Office</span> <span>480 (38.2%)</span></div>
                     <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '2px'}}><span style={{color: '#10b981'}}>● Regional 1</span> <span>320 (25.4%)</span></div>
                     <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '2px'}}><span style={{color: '#f59e0b'}}>● Regional 2</span> <span>250 (19.9%)</span></div>
                     <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '2px'}}><span style={{color: '#8b5cf6'}}>● Regional 3</span> <span>150 (11.9%)</span></div>
                  </div>
               </div>
            </div>

            <div style={styles.chartBox}>
               <h3 style={styles.chartTitle}>Employee Distribution</h3>
               <div style={{display: 'flex', justifyContent: 'space-around', alignItems: 'center', height: '100%'}}>
                  <div style={{textAlign: 'center'}}>
                     <Users size={40} color="#3b82f6" />
                     <div style={{fontSize: '24px', fontWeight: 'bold'}}>780</div>
                     <div style={{fontSize: '12px', color: '#666'}}>Male</div>
                     <div style={{fontSize: '14px', fontWeight: 'bold', color: '#3b82f6'}}>62.10%</div>
                  </div>
                  <div style={{height: '50px', width: '1px', background: '#eee'}}></div>
                  <div style={{textAlign: 'center'}}>
                     <Users size={40} color="#ec4899" />
                     <div style={{fontSize: '24px', fontWeight: 'bold'}}>476</div>
                     <div style={{fontSize: '12px', color: '#666'}}>Female</div>
                     <div style={{fontSize: '14px', fontWeight: 'bold', color: '#ec4899'}}>37.90%</div>
                  </div>
               </div>
            </div>
         </div>
      </section>

    </div>
  );
};

// --- SUB-COMPONENTS ---

const StatCard = ({ icon, title, value, sub, color }) => (
  <div style={{...styles.statCard, borderTop: `4px solid ${color}`}}>
    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'start'}}>
       <div>
          <div style={{fontSize: '12px', color: '#6b7280', marginBottom: '4px'}}>{title}</div>
          <div style={{fontSize: '24px', fontWeight: 'bold', color: '#1f2937'}}>{value}</div>
          <div style={{fontSize: '11px', color: '#9ca3af', marginTop: '4px'}}>{sub}</div>
       </div>
       <div style={{color: color, opacity: 0.2}}>{icon}</div>
    </div>
  </div>
);

const MiniStat = ({ icon, label, value, sub, color }) => (
   <div style={{background: '#fff', padding: '10px', borderRadius: '6px', border: '1px solid #e5e7eb', flex: 1, minWidth: '100px'}}>
      <div style={{display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '5px'}}>
         <span style={{color: color}}>{icon}</span>
         <span style={{fontSize: '11px', color: '#6b7280'}}>{label}</span>
      </div>
      <div style={{fontSize: '18px', fontWeight: 'bold', color: '#1f2937'}}>{value}</div>
      {sub && <div style={{fontSize: '10px', color: '#9ca3af'}}>{sub}</div>}
   </div>
);

// --- STYLES ---

const styles = {
  container: {
    fontFamily: '"Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    backgroundColor: '#f3f4f6',
    minHeight: '100vh',
    padding: '20px',
    color: '#1f2937'
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px'
  },
  title: {
    fontSize: '24px',
    fontWeight: '700',
    margin: 0,
    color: '#111827'
  },
  subtitle: {
    fontSize: '12px',
    color: '#6b7280',
    margin: '4px 0 0 0'
  },
  refreshBtn: {
    background: '#fff',
    border: '1px solid #d1d5db',
    padding: '8px 16px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: '600',
    cursor: 'pointer',
    color: '#374151'
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: '8px',
    padding: '20px',
    marginBottom: '20px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
  },
  sectionTitle: {
    fontSize: '16px',
    fontWeight: '700',
    marginBottom: '15px',
    paddingBottom: '10px',
    borderBottom: '1px solid #e5e7eb',
    color: '#111827'
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: '15px',
    marginBottom: '20px'
  },
  statCard: {
    backgroundColor: '#fff',
    padding: '15px',
    borderRadius: '8px',
    border: '1px solid #e5e7eb',
    boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
  },
  circleChartContainer: {
    position: 'relative',
    width: '100%',
    height: '120px'
  },
  circleCenter: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    textAlign: 'center',
    width: '100%'
  },
  circleValue: {
    display: 'block',
    fontSize: '20px',
    fontWeight: 'bold',
    color: '#3b82f6'
  },
  circleLabel: {
    display: 'block',
    fontSize: '10px',
    color: '#6b7280'
  },
  chartsRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: '20px'
  },
  chartBox: {
    backgroundColor: '#fff',
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
    padding: '15px',
    minHeight: '300px'
  },
  chartTitle: {
    fontSize: '14px',
    fontWeight: '600',
    marginBottom: '15px',
    color: '#374151'
  },
  twoColumnGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '20px'
  },
  miniStatsGrid: {
    display: 'flex',
    gap: '10px',
    marginBottom: '15px',
    flexWrap: 'wrap'
  },
  simpleTable: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '12px'
  },
  linkBtn: {
    background: 'none',
    border: 'none',
    color: '#3b82f6',
    fontSize: '12px',
    cursor: 'pointer',
    marginTop: '10px',
    padding: 0
  },
  workforceGrid: {
     display: 'grid',
     gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
     gap: '20px'
  }
};

// Add simple table styles via global CSS or inline
const styleSheet = document.createElement("style");
styleSheet.innerText = `
  .simpleTable th { text-align: left; padding: 8px; background: #f9fafb; font-weight: 600; color: #6b7280; border-bottom: 1px solid #e5e7eb; }
  .simpleTable td { padding: 8px; border-bottom: 1px solid #f3f4f6; }
  .simpleTable tr:last-child td { border-bottom: none; }
`;
document.head.appendChild(styleSheet);

export default AdminDashboard;