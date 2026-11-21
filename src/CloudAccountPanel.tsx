import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import {
  authenticateProvider,
  endSession,
  firebaseConfigured,
  readCloudSnapshot,
  saveCloudSnapshot,
  signUpWithEmail,
  startGuestSession,
  watchAuth,
  type CloudSnapshot,
} from "./firebaseClient";

export type { CloudSnapshot } from "./firebaseClient";

export function CloudAccountPanel({snapshot,onRestore,onClose}:{snapshot:CloudSnapshot; onRestore:(snapshot:CloudSnapshot)=>void; onClose:()=>void}) {
  const [user,setUser]=useState<User|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const [native,setNative]=useState(false);
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [name,setName]=useState("");
  const [adBusy,setAdBusy]=useState(false);
  const [adMsg,setAdMsg]=useState("");
  const [adErr,setAdErr]=useState(false);

  const handleWatchAd = async () => {
    setAdBusy(true); setAdMsg(""); setAdErr(false);
    try {
      const { showGemsRewardAd } = await import("./ads/rewarded");
      showGemsRewardAd((result) => {
        setAdBusy(false);
        if (result.status === "earned" && result.verified && result.gemsAwarded) {
          // Dispatch event that App.tsx will listen to
          window.dispatchEvent(new CustomEvent("bb-gem-reward", { detail: { gems: result.gemsAwarded } }));
          setAdMsg(`+${result.gemsAwarded} GEMS AWARDED!`);
        } else if (result.status === "earned" && !result.verified) {
          setAdMsg("Ad completed but reward not verified.");
          setAdErr(true);
        } else {
          setAdMsg("Ad not ready. Please try again.");
          setAdErr(true);
        }
      });
    } catch {
      setAdBusy(false);
      setAdMsg("Ad system unavailable.");
      setAdErr(true);
    }
  };
  useEffect(()=>{
    setNative(Boolean((window as Window & {Capacitor?:{isNativePlatform?:()=>boolean}}).Capacitor?.isNativePlatform?.()));
    return watchAuth(setUser);
  },[]);
  const run=async(action:()=>Promise<void>)=>{
    setBusy(true);setError("");setMessage("");
    try{await action();}catch(e){setError(e instanceof Error?e.message:"Something went wrong. Check your Firebase setup and try again.");}
    finally{setBusy(false);}
  };
  const signIn=(provider:"google"|"facebook")=>run(async()=>{
    await authenticateProvider(provider);
    setMessage("Account connected. Your local progress is still on this device until you sync it.");
  });
  const nativeNote=native?"Native Android Google/Facebook OAuth is not wired yet. Guest mode works; complete the native OAuth setup before using social sign-in in the Android app.":"";
  return <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Account and cloud save">
    <section className="panel-arcade anim-pop w-full max-w-[520px] max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3"><h2 className="font-pixel text-[14px] text-neon">PLAYER ACCOUNT</h2><button onClick={onClose} className="font-pixel text-[8px] border border-line text-dim px-3 py-2">CLOSE</button></div>
      {!firebaseConfigured && <div className="border border-ember/60 bg-ember/10 p-3 text-[12px] text-ink"><strong>Firebase setup needed.</strong> Copy <code>.env.example</code> to <code>.env.local</code>, add your Firebase web app config, then enable Anonymous, Google and Facebook providers in Firebase Console.</div>}
      {firebaseConfigured && <>
        <div className="border border-line bg-[#0b1022] p-3 text-[12px] text-dim">{user?<>Signed in as <strong className="text-ink">{user.email||user.displayName||`Player ${user.uid.slice(0,8)}`}</strong>{user.isAnonymous&&<span className="text-ember"> · guest account</span>}</>:"Not signed in. Start as a guest or connect Google/Facebook."}</div>
        {!user && <button disabled={busy||!firebaseConfigured} onClick={()=>run(async()=>{await startGuestSession();setMessage("Guest account ready. Connect Google or Facebook later to keep progress across devices.");})} className="border border-neon text-neon px-4 py-3 font-pixel text-[8px] disabled:opacity-50">PLAY AS GUEST</button>}
        {!user && <div className="border border-line p-3 flex flex-col gap-2">
          <h3 className="font-pixel text-[8px] text-flame">CREATE ACCOUNT</h3>
          <input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="EMAIL" className="bg-black/40 border border-line text-ink px-3 py-2 text-[12px] outline-none focus:border-flame" />
          <input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="PASSWORD" className="bg-black/40 border border-line text-ink px-3 py-2 text-[12px] outline-none focus:border-flame" />
          <input type="text" value={name} onChange={e=>setName(e.target.value)} placeholder="DISPLAY NAME (optional)" className="bg-black/40 border border-line text-ink px-3 py-2 text-[12px] outline-none focus:border-flame" />
          <button disabled={busy||!firebaseConfigured} onClick={()=>run(async()=>{await signUpWithEmail(email,password,name);setMessage("Account created. Your local progress is still on this device until you sync it.");})} className="border border-flame text-flame px-4 py-3 font-pixel text-[8px] disabled:opacity-50">CREATE ACCOUNT</button>
        </div>}
        <div className="grid grid-cols-2 gap-2"><button disabled={busy||!firebaseConfigured||native} onClick={()=>signIn("google")} className="border border-line text-ink px-3 py-3 font-pixel text-[7px] disabled:opacity-40">{user?.isAnonymous?"LINK GOOGLE":"CONTINUE WITH GOOGLE"}</button><button disabled={busy||!firebaseConfigured||native} onClick={()=>signIn("facebook")} className="border border-line text-ink px-3 py-3 font-pixel text-[7px] disabled:opacity-40">{user?.isAnonymous?"LINK FACEBOOK":"CONTINUE WITH FACEBOOK"}</button></div>
        {nativeNote&&<p className="text-[11px] text-ember">{nativeNote}</p>}
        <div className="border-t border-line pt-3 flex flex-col gap-2"><h3 className="font-pixel text-[8px] text-flame">CLOUD SAVE · MANUAL SYNC</h3><p className="text-[11px] text-dim">Choose explicitly whether to upload this device or replace it with the cloud save. Avoid overwriting progress by accident.</p><div className="grid grid-cols-2 gap-2"><button disabled={busy||!user} onClick={()=>run(async()=>{await saveCloudSnapshot(user!.uid,snapshot);setMessage("This device's save was uploaded to your account.");})} className="border border-flame text-flame px-3 py-3 font-pixel text-[7px] disabled:opacity-40">UPLOAD THIS DEVICE</button><button disabled={busy||!user} onClick={()=>run(async()=>{const remote=await readCloudSnapshot(user!.uid);if(!remote){setMessage("No cloud save exists yet. Upload this device to create one.");return;}onRestore(remote);setMessage("Cloud save loaded on this device.");})} className="border border-line text-ink px-3 py-3 font-pixel text-[7px] disabled:opacity-40">LOAD CLOUD SAVE</button></div></div>
        {user&&<button disabled={busy} onClick={()=>run(async()=>{await endSession();setMessage("Signed out. This device's local save remains available.");})} className="self-start border border-line text-dim px-3 py-2 font-pixel text-[7px] disabled:opacity-50">SIGN OUT</button>}
      </>}
      <div className="border border-line bg-black/20 p-3"><h3 className="font-pixel text-[8px] text-ember mb-2">REWARDED ADS</h3><p className="text-[11px] text-dim">Watch a short video to earn <span className="text-mag">3 GEMS</span>. Gems buy premium galaxy skins.</p><button onClick={handleWatchAd} disabled={adBusy} className="mt-2 border border-mag text-mag px-3 py-2 font-pixel text-[7px] hover:bg-mag/10 cursor-pointer disabled:opacity-50">{adBusy?"LOADING…":"WATCH AD · +3 GEMS"}</button>{adMsg && <p className="text-[10px] mt-1" style={{color: adErr?"#ff3d5a":"#3ef2ff"}}>{adMsg}</p>}</div>
      <p className="text-[10px] leading-relaxed text-dim">Cloud saves are tied to your Firebase user ID. Client-side game currency can be changed by a modified client; do not treat BP or local scores as purchases or trusted competitive results.</p>
      {message&&<p role="status" className="text-[11px] text-neon">{message}</p>}{error&&<p role="alert" className="text-[11px] text-blood">{error}</p>}{busy&&<p className="text-[10px] text-dim">Working…</p>}
    </section>
  </div>;
}
