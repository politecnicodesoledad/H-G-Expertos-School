import crypto from 'node:crypto';

const hash = (v) => crypto.createHash('sha256').update(String(v)).digest();
const sign = (v) => crypto.createHmac('sha256', hash('hg-sesion:' + process.env.ADMIN_PASSWORD)).update(v).digest('hex');
const same = (a, b) => crypto.timingSafeEqual(hash(a), hash(b));

export const configured = () => Boolean(process.env.ADMIN_PASSWORD);
export const checkPassword = (p) => configured() && same(p, process.env.ADMIN_PASSWORD);

export function createToken() {
  const exp = String(Date.now() + 8 * 60 * 60 * 1000); // 8 horas
  return exp + '.' + sign(exp);
}

export function validToken(token) {
  if (!configured()) return false;
  const [exp, mac] = String(token || '').split('.');
  return Boolean(exp && mac) && Number(exp) > Date.now() && same(mac, sign(exp));
}

export const authorized = (req) => validToken((req.headers.authorization || '').replace(/^Bearer /, ''));
