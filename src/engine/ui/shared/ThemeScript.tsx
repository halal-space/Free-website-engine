export function ThemeScript({ storeId }: { storeId: string }) {
  const safeStoreId = JSON.stringify(storeId);
  const script = `(function(){try{var k='rooqx:theme:'+${safeStoreId};var s=localStorage.getItem(k)||'system';var d=s==='dark'||(s==='system'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);var t=d?'dark':'light';var r=document.documentElement;r.setAttribute('data-theme',t);r.classList.toggle('dark',d);}catch(e){}})();`;

  return <script suppressHydrationWarning>{script}</script>;
}
