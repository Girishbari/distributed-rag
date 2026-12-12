import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Router, type NextFunction, type Request, type Response } from "express";
import { database } from "./database";

const scryptAsync = promisify(scrypt) as (password: string, salt: string, length: number) => Promise<Buffer>;

const SESSION_COOKIE = "session";
const SESSION_DAYS = 30;

/**
 * Hashes a password with scrypt and a random salt.
 * @returns "salt:hash", both hex, ready to store in users.password_hash
 */
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = await scryptAsync(password, salt, 64);
  return `${salt}:${hash.toString("hex")}`;
}

/**
 * Checks a password against a stored "salt:hash" value.
 * Uses timingSafeEqual so the comparison time does not leak how many bytes matched.
 */
export async function verifyPassword(password: string, storedHash: string) {
  const [salt, expectedHex] = storedHash.split(":");
  const actual = await scryptAsync(password, salt, 64);
  return timingSafeEqual(actual, Buffer.from(expectedHex, "hex"));
}

/**
 * Stores only a SHA-256 of the session token, so a leaked sessions table cannot be used to log in.
 */
function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Creates a session row and sets it as an httpOnly cookie, which browser JavaScript cannot read.
 */
async function startSession(response: Response, userId: string) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await database.query("insert into sessions (token, user_id, expires_at) values ($1, $2, $3)", [
    hashToken(token),
    userId,
    expiresAt,
  ]);
  response.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires: expiresAt,
  });
}

/**
 * Reads the session token from the Cookie header.
 */
function readSessionToken(request: Request) {
  const cookies = request.headers.cookie?.split(";").map((part) => part.trim()) ?? [];
  const sessionCookie = cookies.find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`));
  return sessionCookie?.slice(SESSION_COOKIE.length + 1);
}

/**
 * Reads email and password from the body and returns an error message if either is unusable.
 */
function readCredentials(body: unknown) {
  const { email, password } = (body ?? {}) as { email?: unknown; password?: unknown };
  if (typeof email !== "string" || !email.includes("@")) return { error: "Enter a valid email." };
  if (typeof password !== "string" || password.length < 8) return { error: "Password must be at least 8 characters." };
  return { email: email.trim().toLowerCase(), password };
}

/**
 * Express middleware: lets the request through only with a valid session,
 * and puts the signed-in user's id on response.locals.userId for the route handlers.
 */
export async function requireUser(request: Request, response: Response, next: NextFunction) {
  const token = readSessionToken(request);
  if (!token) return response.status(401).json({ error: "Sign in first." });

  const result = await database.query("select user_id from sessions where token = $1 and expires_at > now()", [
    hashToken(token),
  ]);
  if (result.rowCount === 0) return response.status(401).json({ error: "Your session has expired. Sign in again." });

  response.locals.userId = result.rows[0].user_id;
  next();
}

export const authRouter = Router();

authRouter.post("/signup", async (request, response) => {
  const credentials = readCredentials(request.body);
  if ("error" in credentials) return response.status(400).json({ error: credentials.error });

  const passwordHash = await hashPassword(credentials.password);
  const inserted = await database.query(
    "insert into users (email, password_hash) values ($1, $2) on conflict (email) do nothing returning id",
    [credentials.email, passwordHash]
  );
  if (inserted.rowCount === 0) return response.status(409).json({ error: "An account with this email already exists." });

  const userId = inserted.rows[0].id;
  await startSession(response, userId);
  response.status(201).json({ id: userId, email: credentials.email });
});

authRouter.post("/signin", async (request, response) => {
  const credentials = readCredentials(request.body);
  if ("error" in credentials) return response.status(400).json({ error: credentials.error });

  const found = await database.query("select id, password_hash from users where email = $1", [credentials.email]);
  const user = found.rows[0];
  if (!user || !(await verifyPassword(credentials.password, user.password_hash))) {
    return response.status(401).json({ error: "Wrong email or password." });
  }

  await startSession(response, user.id);
  response.json({ id: user.id, email: credentials.email });
});

authRouter.post("/signout", async (request, response) => {
  const token = readSessionToken(request);
  if (token) await database.query("delete from sessions where token = $1", [hashToken(token)]);
  response.clearCookie(SESSION_COOKIE);
  response.status(204).end();
});

authRouter.get("/me", requireUser, async (_request, response) => {
  const found = await database.query("select id, email from users where id = $1", [response.locals.userId]);
  response.json(found.rows[0]);
});
