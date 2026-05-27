module.exports = {
  apps: [
    {
      name: 'smtp-to-cf',
      script: 'dist/index.js',
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '256M',
      kill_timeout: 10000,
      env: { NODE_ENV: 'production' },
    },
  ],
};
