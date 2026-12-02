import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import {
  authenticateProvider,
  endSession,
  firebaseConfigured,
  linkGuestToEmail,
  resetPasswordWithEmail,
  signInWithEmail,
  signUpWithEmail,
  watchAuth,
  saveCloudSnapshot,
  readCloudSnapshot,
  type CloudSnapshot,
} from "./firebaseClient";

const IconX = () => (<svg viewBox="0 0 16 16" className="w-3.5 h-3.5 fill-none"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>);

export interface CloudAccountPanelProps {
  onClose: () => void;
  /** Read this device's local progress (loadout + high scores) for a cloud upload. */
  getLocalSnapshot: () => CloudSnapshot;
  /** Apply a cloud snapshot to this device (replaces local loadout + high scores). */
  applyCloudSnapshot: (s: CloudSnapshot) => void;
}

export function CloudAccountPanel({onClose, getLocalSnapshot, applyCloudSnapshot}:{onClose:()=>void, getLocalSnapshot:()=>CloudSnapshot, applyCloudSnapshot:(s:CloudSnapshot)=>void}) {
  const [user,setUser]=useState<User|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [confirmPassword,setConfirmPassword]=useState("");
  const [name,setName]=useState("");
  const [showGuestNickname,setShowGuestNickname]=useState(false);
  const [guestNickname,setNicknameInput]=useState("");
  // Local-only guest: nickname is stored in localStorage; no Firebase session is created.
  const [guestActive,setGuestActive]=useState(false);
  // Two-step confirmation state for destructive cloud actions
  const [armCopy,setArmCopy]=useState(false);
  const [armLoad,setArmLoad]=useState(false);

  const [isLoginMode, setIsLoginMode] = useState(false);

  // Restore local guest marker from localStorage on mount
  useEffect(()=>{
    try {
      if (localStorage.getItem("guestNickname") !== null) setGuestActive(true);
    } catch {}
  }, []);

  // Listen for auth state changes — the UI reflects Firebase's actual auth state
  useEffect(() => {
    if (!firebaseConfigured) return;
    const unsub = watchAuth((u) => {
      setUser(u);
      setArmCopy(false); setArmLoad(false);
    });
    return () => unsub();
  }, []);

  // Get display name for current user
  const getDisplayName = (u: User | null): string => {
    if (!u) return "";
    if (u.displayName) return u.displayName;
    if (u.email) return u.email;
    return `Player ${u.uid.slice(0,8)}`;
  };

  const run=async(action:()=>Promise<void>)=>{
    setBusy(true);setError("");setMessage("");
    try{await action();}catch(e){
      const msg = e instanceof Error ? e.message : "Something went wrong. Check your Firebase setup and try again.";
      setError(msg);
    }
    finally{setBusy(false);}
  };

  const signIn=(provider:"google")=>run(async()=>{
    await authenticateProvider(provider);
    setMessage("Account connected.");
  });

  const isAndroid = /Android/i.test(navigator.userAgent || "");
  const nativeNote=isAndroid?"Native Android Google OAuth is not wired yet. Guest mode works; complete the native OAuth setup before enabling it in the Android app.":"";

  // --------------------------------------------------------------- EMAIL AUTH
  // Handle LOGIN button - attempts normal login only. Never creates or links on failure.
  const handleLoginAttempt = async () => {
    const trimmedEmail = email.trim();
    // NOTE: password is NOT trimmed - users may intentionally use them
    const rawPassword = password;

    if (!trimmedEmail || !rawPassword) {
      setError("Email and password are required");
      return;
    }

    try {
      await signInWithEmail(trimmedEmail, rawPassword);
      setMessage("Signed in. Use COPY / LOAD below to move progress between this device and the cloud.");
      setEmail(""); setPassword(""); setConfirmPassword(""); setName("");
    } catch (e: unknown) {
      const err = e instanceof Error ? e : new Error("Unknown error");
      // If login fails, don't auto-create - let them choose next action
      if (err.message.includes("operation-not-allowed")) {
        setError("Email/password sign-in is not enabled in Firebase Console.");
      } else if (err.message.includes("invalid-credential") || err.message.includes("user-not-found")) {
        // A generic "invalid credentials" result is NOT proof the email is registered;
        // modern SDKs surface user-not-found and wrong-password as this code.
        setError("Email or password doesn't match an account on this project. Check both, or use CREATE ACCOUNT / Forgot password.");
      } else if (err.message.includes("wrong-password")) {
        setError("Incorrect password. Try again or use 'Forgot password?'");
      } else if (err.message.includes("too-many-requests")) {
        setError("Too many attempts. Wait a minute and try again.");
      } else {
        setError(err.message);
      }
    }
  };

  // Handle CREATE ACCOUNT button
  const handleCreateAccount = async () => {
    const trimmedEmail = email.trim();
    // NOTE: password and confirmPassword are NOT trimmed - preserve user's input
    const rawPassword = password;
    const rawConfirmPassword = confirmPassword;
    const trimmedName = name.trim().slice(0, 20);

    if (!trimmedEmail || !rawPassword) {
      setError("Email and password are required");
      return;
    }

    if (rawPassword !== rawConfirmPassword) {
      setError("Passwords do not match. Please try again.");
      return;
    }

    try {
      await signUpWithEmail(trimmedEmail, rawPassword, trimmedName);
      setMessage("Account created. You are now signed in.");
      setEmail(""); setPassword(""); setConfirmPassword(""); setName("");
    } catch (e: unknown) {
      const err = e instanceof Error ? e : new Error("Unknown error");
      if (err.message.includes("operation-not-allowed")) {
        setError("Email/password sign-in is not enabled in Firebase Console.");
      } else if (err.message.includes("email-already-in-use")) {
        setError("Email already registered. Use LOGIN to sign in.");
      } else {
        setError(err.message);
      }
    }
  };

  // Handle password reset — confirmation never reveals whether the email exists
  const handlePasswordReset = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Enter your email above, then tap the button again.");
      return;
    }
    try {
      await resetPasswordWithEmail(trimmedEmail);
      setMessage("If an account exists with this email, a reset link is on its way.");
    } catch (e: unknown) {
      const err = e instanceof Error ? e : new Error("Unknown error");
      // user-not-found must NOT be surfaced — it would leak registration status.
      if (err.message.includes("user-not-found")) {
        setMessage("If an account exists with this email, a reset link is on its way.");
      } else if (err.message.includes("operation-not-allowed")) {
        setError("Password reset is unavailable. Enable Email/Password sign-in in Firebase Console.");
      } else {
        setError(err.message);
      }
    }
  };

  // Legacy: link email/password to an existing ANONYMOUS Firebase user (UID preserved).
  // Only reachable when a legacy anonymous user is signed in from an older build.
  const handleLinkGuestToEmail = async () => {
    const trimmedEmail = email.trim();
    // NOTE: password is NOT trimmed - preserve user's input
    const rawPassword = password;

    if (!trimmedEmail || !rawPassword) {
      setError("Email and password are required");
      return;
    }

    try {
      await linkGuestToEmail(trimmedEmail, rawPassword);
      setMessage("Account linked — your guest UID kept its cloud save. Use COPY / LOAD to move progress.");
      setEmail(""); setPassword(""); setConfirmPassword(""); setName("");
    } catch (e: unknown) {
      const err = e instanceof Error ? e : new Error("Unknown error");
      if (err.message.includes("email-already-in-use") || err.message.includes("user-disabled")) {
        setError("That email is already linked to a different account. Sign out first, then use LOGIN.");
      } else if (err.message.includes("no-account") || err.message.includes("No active guest")) {
        setError("No guest session to link.");
      } else {
        setError(err.message);
      }
    }
  };

  // --------------------------------------------------------------- GUEST (LOCAL ONLY)
  // No Firebase calls. The nickname is stored in localStorage so the menu can greet
  // the player. Game progress already lives in localStorage via the save module.
  const handleGuestSubmit = () => {
    const trimmed = guestNickname.trim().slice(0, 20);
    try {
      if (trimmed.length > 0) localStorage.setItem("guestNickname", trimmed);
      else localStorage.setItem("guestNickname", ""); // empty marker → "Guest"
    } catch {}
    setMessage(trimmed.length > 0 ? `Welcome, ${trimmed}! Progress stays on this device.` : "Welcome, Guest! Progress stays on this device.");
    setShowGuestNickname(false);
    setNicknameInput("");
    setGuestActive(true);
  };

  const localGuestName = (() => {
    try { return localStorage.getItem("guestNickname") || "Guest"; } catch { return "Guest"; }
  })();

  // --------------------------------------------------------------- CLOUD MIGRATION (explicit, confirmed)
  // After signing in, the player can explicitly copy this device's local (guest)
  // progress to their cloud save. Nothing is written unless the player confirms.
  const handleCopyLocalToCloud = () => {
    if (!user) return;
    if (!armCopy) { setArmCopy(true); setError(""); setMessage(""); return; }
    setArmCopy(false);
    const uid = user.uid;
    run(async () => {
      const snap = getLocalSnapshot();
      await saveCloudSnapshot(uid, snap);
      setMessage("Local progress copied to your cloud save.");
    });
  };

  // Explicit download: replace this device's local progress with the cloud save.
  const handleLoadCloudSave = () => {
    if (!user) return;
    if (!armLoad) { setArmLoad(true); setError(""); setMessage(""); return; }
    setArmLoad(false);
    const uid = user.uid;
    run(async () => {
      const snap = await readCloudSnapshot(uid);
      if (!snap) { setError("No cloud save found for this account yet."); return; }
      applyCloudSnapshot(snap);
      setMessage("Cloud save loaded onto this device.");
    });
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Player account">
      <section className="panel-arcade anim-pop w-full max-w-[520px] max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3"><h2 className="font-pixel text-[14px] text-neon">PLAYER ACCOUNT</h2><button onClick={onClose} className="flex items-center gap-1.5 font-pixel text-[8px] border border-line text-blood px-3 py-2 hover:border-blood/60 cursor-pointer"><IconX/> CLOSE</button></div>
        {!firebaseConfigured && <div className="border border-ember/60 bg-ember/10 p-3 text-[12px] text-ink"><strong>Firebase setup needed.</strong> Copy <code>.env.example</code> to <code>.env.local</code>, add your Firebase web app config, then enable Email/Password and Google providers in Firebase Console. Guest play works without any of this — progress stays on this device.</div>}
        {firebaseConfigured && (
          <div>
            {/* ---- status line ---- */}
            <div className="border border-line bg-[#0b1022] p-3 text-[12px] text-dim">
              {user
                ? user.isAnonymous
                  ? "Guest (legacy Firebase guest session)"
                  : `Signed in as ${getDisplayName(user)}`
                : guestActive
                  ? `Local guest: ${localGuestName} — progress on this device only`
                  : "Not signed in. Play locally, or connect an account."}
            </div>

            {/* ---- local guest box ---- */}
            {guestActive && !user && (
              <div className="border border-emerald/40 bg-emerald/5 p-3 text-center">
                <p className="font-pixel text-[8px] text-emerald mb-1">LOCAL MODE</p>
                <p className="text-[11px] text-ink">{localGuestName}</p>
                <p className="text-[10px] text-dim mt-1">Progress is saved on this device only. Sign in above (or via Google) and use COPY to move it to the cloud.</p>
              </div>
            )}

            {/* ---- play as guest (no Firebase call) ---- */}
            {!user && !guestActive && (
              <button disabled={busy} onClick={() => { setShowGuestNickname(true); }} className="border border-neon text-neon px-4 py-3 font-pixel text-[8px] disabled:opacity-50 cursor-pointer">PLAY LOCALLY</button>
            )}

            {/* ---- email form (signed out, or legacy anonymous) ---- */}
            {(!user || user.isAnonymous) && (
              <div className="border border-line p-3 flex flex-col gap-2">
                <div className="flex gap-2 mb-1">
                  <button onClick={()=>setIsLoginMode(false)} className={`flex-1 font-pixel text-[7px] py-1.5 cursor-pointer ${!isLoginMode ? "border-neon bg-neon/10 text-neon" : "border-line/30 bg-[#0a0f26] text-dim"}`}>CREATE ACCOUNT</button>
                  <button onClick={()=>setIsLoginMode(true)} className={`flex-1 font-pixel text-[7px] py-1.5 cursor-pointer ${isLoginMode ? "border-neon bg-neon/10 text-neon" : "border-line/30 bg-[#0a0f26] text-dim"}`}>LOGIN</button>
                </div>
                <h3 className="font-pixel text-[8px] text-flame">{isLoginMode ? "LOGIN TO EXISTING ACCOUNT" : "CREATE ACCOUNT"}</h3>
                <input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="EMAIL" className="bg-black/40 border border-line text-ink px-3 py-2 text-[12px] outline-none focus:border-flame" />
                <input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="PASSWORD" className="bg-black/40 border border-line text-ink px-3 py-2 text-[12px] outline-none focus:border-flame" />
                {isLoginMode && (
                  <button onClick={handlePasswordReset} disabled={busy} className="text-[8px] text-dim underline hover:text-neon font-pixel cursor-pointer disabled:opacity-50">Forgot password?</button>
                )}
                {!isLoginMode && (
                  <>
                    <input type="password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="CONFIRM PASSWORD" className="bg-black/40 border border-line text-ink px-3 py-2 text-[12px] outline-none focus:border-flame" />
                    <input type="text" value={name} onChange={e=>setName(e.target.value)} placeholder="DISPLAY NAME (optional)" maxLength={20} className="bg-black/40 border border-line text-ink px-3 py-2 text-[12px] outline-none focus:border-flame" />
                  </>
                )}
                <button disabled={busy || !firebaseConfigured} onClick={()=>{
                  if (isLoginMode) handleLoginAttempt();
                  else if (user?.isAnonymous) handleLinkGuestToEmail();
                  else handleCreateAccount();
                }} className="border border-flame text-flame px-4 py-3 font-pixel text-[8px] disabled:opacity-50 cursor-pointer">{isLoginMode ? "LOGIN" : user?.isAnonymous ? "LINK GUEST TO EMAIL" : "CREATE ACCOUNT"}</button>
              </div>
            )}

            {/* ---- google ---- */}
            <div className="grid grid-cols-2 gap-2">
              <button disabled={busy || !firebaseConfigured || isAndroid} onClick={()=>signIn("google")} className="border border-line text-ink px-3 py-3 font-pixel text-[7px] disabled:opacity-40 cursor-pointer">CONTINUE WITH GOOGLE</button>
            </div>
            {nativeNote && <p className="text-[11px] text-ember">{nativeNote}</p>}

            {/* ---- explicit cloud migration (two-step confirm) ---- */}
            {user && !user.isAnonymous && (
              <div className="border border-line p-3 flex flex-col gap-2">
                <p className="font-pixel text-[8px] text-dim">PROGRESS MIGRATION</p>
                <button disabled={busy} onClick={handleCopyLocalToCloud} className={`px-3 py-2.5 font-pixel text-[7px] cursor-pointer disabled:opacity-50 ${armCopy ? "border-fire bg-[#3a1500] text-flame" : "border-neon text-neon"}`}>
                  {armCopy ? "CONFIRM — OVERWRITE CLOUD SAVE?" : "COPY DEVICE PROGRESS → CLOUD"}
                </button>
                <button disabled={busy} onClick={handleLoadCloudSave} className={`px-3 py-2.5 font-pixel text-[7px] cursor-pointer disabled:opacity-50 ${armLoad ? "border-blood bg-[#3a0010] text-blood" : "border-line text-dim"}`}>
                  {armLoad ? "CONFIRM — REPLACE DEVICE PROGRESS?" : "LOAD CLOUD SAVE → DEVICE"}
                </button>
                <p className="text-[9px] text-dim leading-relaxed">Copy uploads this device's progress to your cloud save (cloud is overwritten on success). Load replaces this device's progress with the cloud save. Neither runs automatically.</p>
              </div>
            )}

            {user && (
              <button disabled={busy} onClick={()=>run(async()=>{await endSession();setMessage("Signed out. This device's local progress is untouched.");})} className="self-start border border-line text-dim px-3 py-2 font-pixel text-[7px] disabled:opacity-50 cursor-pointer">SIGN OUT</button>
            )}
          </div>
        )}
        <p className="text-[10px] leading-relaxed text-dim">Playing locally keeps progress on this device. Sign in (Google) to store progress in the cloud and play across devices.</p>
        {message && <p role="status" className="text-[11px] text-neon">{message}</p>}
        {error && <p role="alert" className="text-[11px] text-blood">{error}</p>}
        {busy && <p className="text-[10px] text-dim">Working…</p>}
      </section>

      {/* Local Nickname Popup */}
      {showGuestNickname && (
        <div className="fixed inset-0 z-[101] bg-black/80 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Guest nickname">
          <section className="panel-arcade anim-pop w-full max-w-[400px] p-6 flex flex-col gap-3">
            <h3 className="font-pixel text-[12px] text-neon">ENTER NICKNAME</h3>
            <p className="text-[10px] text-dim">Optional: enter a name to be greeted on the main menu. Stays on this device — no account is created.</p>
            <input
              type="text"
              value={guestNickname}
              onChange={e=>setNicknameInput(e.target.value)}
              placeholder="NICKNAME (optional)"
              maxLength={20}
              className="bg-black/40 border border-line text-ink px-3 py-2 text-[12px] outline-none focus:border-neon"
              onKeyDown={e=>e.key==="Enter" && handleGuestSubmit()}
            />
            <div className="flex gap-2 justify-end pt-1">
              <button onClick={()=>{setShowGuestNickname(false); setNicknameInput("");}} className="border border-line text-dim px-4 py-2 font-pixel text-[7px] cursor-pointer">CANCEL</button>
              <button onClick={handleGuestSubmit} className="border border-neon text-neon px-4 py-2 font-pixel text-[7px] cursor-pointer">CONTINUE LOCALLY</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}