import { S, applyTheme, mountShell, h } from './core.js';
import { startWatcher } from './pages1.js';
import './pages2.js';
import './pages3.js';
import './pages4.js';

window.__boot && window.__boot.stage('app.js start');
try {
  applyTheme();
  mountShell('home');
  startWatcher();
  window.__boot && window.__boot.done();
} catch (e) {
  var d = document.getElementById('boot-diag');
  if (d) { d.textContent = 'Startup error: ' + (e && e.message) + '\n' + (e && e.stack || ''); document.getElementById('boot').className = 'failed'; }
  throw e;
}
