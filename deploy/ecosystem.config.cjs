// pm2 start deploy/ecosystem.config.cjs --env production && pm2 save && pm2 startup
module.exports = {
  apps: [{
    name: 'kannan-api',
    cwd: '/srv/kannan/backend',
    script: 'dist/server.js',
    instances: 1,               // the notification dispatcher runs in-process; keep 1 instance (or move it to a worker before scaling)
    exec_mode: 'fork',
    max_memory_restart: '600M',
    kill_timeout: 8000,
    env_production: { NODE_ENV: 'production' },
    out_file: '/var/log/kannan/out.log', error_file: '/var/log/kannan/err.log', time: true,
  }],
};
