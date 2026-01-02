import { Link } from 'react-router-dom';
import { PRESETS } from '@engine/presets/presets';
import { useTheme } from '@app/store/theme';

export default function Home() {
  const theme = useTheme(s => s.theme);
  const toggle = useTheme(s => s.toggle);
  const dominance = PRESETS.filter(p => p.mode === 'dominance');
  const infection = PRESETS.filter(p => p.mode === 'infection');
  return (
    <div style={{ padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>Sim Shorts</h1>
        <button className="btn" onClick={toggle}>{theme === 'dark' ? 'Light' : 'Dark'} Mode</button>
      </div>
      <p>Select a mode, then a preset:</p>
      <h2 style={{ marginTop: 16 }}>Dominance</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
        {dominance.map((p) => (
          <Link key={p.id} to={`/run/${p.id}`} className="card" style={{ padding: 12, textDecoration: 'none', color: 'inherit' }}>
            <div style={{ fontWeight: 600 }}>{p.name}</div>
            <div className="label">{p.teams.length} teams</div>
          </Link>
        ))}
      </div>
      <h2 style={{ marginTop: 16 }}>Infection</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
        {infection.map((p) => (
          <Link key={p.id} to={`/run/${p.id}`} className="card" style={{ padding: 12, textDecoration: 'none', color: 'inherit' }}>
            <div style={{ fontWeight: 600 }}>{p.name}</div>
            <div className="label">{p.teams.map(t => t.spawn.count).reduce((a, b) => a + b, 0)} units</div>
          </Link>
        ))}
      </div>
    </div>
  );
}
