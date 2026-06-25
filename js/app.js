// RentFlow main entry point bootstrapping JS module imports.

import { initAuthListener } from './auth.js';
import './ui.js';

// Boot application authentication monitor
initAuthListener();
