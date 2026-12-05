// Dvoufázové ověření: má uživatel ověřený faktor a je relace na úrovni aal2? (JWT už ověřilo getUser)
export const hasMfa = (u: any) => Array.isArray(u?.factors) && u.factors.some((f: any) => f?.status === 'verified');
export function jwtAal(jwt: string): string { try { const p = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(atob(p + '==='.slice((p.length + 3) % 4))).aal || 'aal1'; } catch { return 'aal1'; } }
