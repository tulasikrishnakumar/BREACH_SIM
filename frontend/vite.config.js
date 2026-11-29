import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const apiBypass = (req, res, proxyOptions) => {
  if (req.headers.accept && req.headers.accept.indexOf('html') !== -1) {
    return '/index.html';
  }
};

const proxyConfig = {
  '/phishing': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
    bypass: apiBypass,
  },
  '/phishing-site': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
  },
  '/dashboard': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
    bypass: apiBypass,
  },
  '/auth': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
  },
  '/export': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
  },
  '/scanner': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
  },
  '/sandbox': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
    bypass: apiBypass,
  },
  '/ddos': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
    bypass: apiBypass,
  },
  '/bruteforce': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
    bypass: apiBypass,
  },
  '/risk-profile': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
    bypass: apiBypass,
  },
  '/training': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
    bypass: apiBypass,
  },
  '/reporter': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
    bypass: apiBypass,
  },
  '/remediator': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
    bypass: apiBypass,
  },
  '/cxo-cohort': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
    bypass: apiBypass,
  },
  '/ciso-review': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
    bypass: apiBypass,
  },
  '/ws': {
    target: 'ws://127.0.0.1:8000',
    ws: true,
  }
};

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    allowedHosts: true,
    proxy: proxyConfig
  },
  preview: {
    host: true,
    port: 5173,
    allowedHosts: true,
    proxy: proxyConfig
  }
})