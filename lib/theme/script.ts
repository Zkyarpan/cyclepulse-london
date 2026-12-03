/**
 * Runs synchronously in <head> before first paint (see the Next.js guide
 * "Preventing flash before hydration"). Mirrors `apply` in ./theme.ts.
 */
export const THEME_SCRIPT = `(function(){try{var p=localStorage.getItem("cp-theme");if(p!=="light"&&p!=="dark")p="system";var d=p==="dark"||(p==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;if(d)r.classList.add("dark");r.style.colorScheme=d?"dark":"light";r.dataset.theme=p}catch(e){}})()`;
