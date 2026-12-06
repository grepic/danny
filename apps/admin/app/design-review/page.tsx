import { requireUser } from '../../lib/auth';

const PALETTES = [
  { id: 'pacific', name: 'Pacific Signature (provisional default)', accent: '#5adbd0', paper: '#f3f8f7' },
  { id: 'electric', name: 'Electric Marine', accent: '#c8f767', paper: '#f4f5f1' },
  { id: 'ocean', name: 'Luxury Ocean', accent: '#dfbd87', paper: '#f5f1e8' },
];

/** Private palette comparison for the owner. Not reachable from the public sites; there is no public theme switch. */
export default async function DesignReview() {
  await requireUser();
  return (
    <>
      <h1>Design review — Rent Boats palettes</h1>
      <p className="muted">Modern Marine concept palettes from the supplied design study. The public site uses Pacific Signature until the owner records the <code>palette-approved</code> sign-off. Aloha keeps its Luxury Coastal identity.</p>
      <div className="palettes">
        {PALETTES.map((p) => (
          <section key={p.id} className="pal" style={{ ['--accent' as string]: p.accent, ['--paper' as string]: p.paper }} aria-label={p.name}>
            <div className="pal__hero"><small style={{ color: p.accent, letterSpacing: '.15em', fontWeight: 800, fontSize: 11 }}>DESTIN, FLORIDA</small><b>Go beyond the <em>shore.</em></b></div>
            <div className="pal__body">
              <strong>{p.name}</strong>
              <span className="muted">Accent {p.accent} · Paper {p.paper}</span>
              <button type="button" className="pal__btn">Find your boat ↗</button>
            </div>
          </section>
        ))}
      </div>
      <p className="muted">Screenshots of the original concept are in <code>reference/design/modern-marine/</code>.</p>
    </>
  );
}
