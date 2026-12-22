import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getProfile } from '../api/client';
import Icon, { type IconName } from '../components/Icon';
import styles from './HomePage.module.css';

const LINKS: { id: string; to: string; icon: IconName; name: string; description: string }[] = [
  { id: 'leave', to: '/leave', icon: 'cal', name: 'Leave', description: 'Request time off and see your leave history' },
  { id: 'attendance', to: '/attendance', icon: 'clock', name: 'Attendance', description: 'Check your clock-in records and timesheets' },
  { id: 'payslips', to: '/payslips', icon: 'tag', name: 'Payslips', description: 'Open and download your monthly payslips' },
  { id: 'profile', to: '/profile', icon: 'user', name: 'My profile', description: 'Update your phone, address and emergency contact' },
];

export default function HomePage() {
  const [firstName, setFirstName] = useState('');

  useEffect(() => {
    getProfile()
      .then((profile) => setFirstName(profile.name.split(' ')[0]))
      .catch(() => undefined);
  }, []);

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title">
          <h2 className={styles.title}>Home</h2>
          <span className={styles.muted}>
            {firstName ? `Welcome back, ${firstName}. ` : 'Welcome back. '}Pick where you want to go.
          </span>
        </div>
      </div>
      <div className="page-body">
        <nav aria-label="Self-service" className={`card card-flush ${styles.card}`}>
          <ul className={styles.links}>
            {LINKS.map((link) => (
              <li key={link.id}>
                <Link className={styles.link} to={link.to}>
                  <span className={styles.icon}>
                    <Icon name={link.icon} />
                  </span>
                  <span className={styles.text}>
                    <span className={styles.name}>{link.name}</span>
                    <span className={styles.description}>{link.description}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}
