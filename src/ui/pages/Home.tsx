import { Link } from 'react-router-dom';
import { PRESETS } from '@engine/presets/presets';

export default function Home() {
  return (
    <div style={{ padding: 16, fontFamily: 'system-ui, sans-serif' }}>
      <h1>Sim Shorts</h1>
      <p>Select a preset to run:</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
        {PRESETS.map((p) => (
          <Link key={p.id} to={`/run/${p.id}`} style={{
            border: '1px solid #ddd', borderRadius: 8, padding: 12, textDecoration: 'none', color: 'inherit'
          }}>
            <div style={{ fontWeight: 600 }}>{p.name}</div>
            <div style={{ fontSize: 12, opacity: 0.7 }}>Mode: {p.mode}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}

