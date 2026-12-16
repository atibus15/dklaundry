# Shared locations (included by the HTTP and HTTPS server blocks).

location = /nginx-health {
  access_log off;
  default_type text/plain;
  return 200 "ok\n";
}

location /_next/static/ {
  include /etc/nginx/conf.d/proxy.inc;
  proxy_pass http://doublek_app;
  expires 365d;
  add_header Cache-Control "public, max-age=31536000, immutable";
}

location /api/ {
  limit_req zone=api burst=20 nodelay;
  include /etc/nginx/conf.d/proxy.inc;
  proxy_pass http://doublek_app;
}

location = /admin/login {
  limit_req zone=login burst=10 nodelay;
  limit_req zone=admin burst=300 nodelay;
  include /etc/nginx/conf.d/proxy.inc;
  proxy_pass http://doublek_app;
}

# No trailing slash here: with "location /admin/", nginx answers "/admin" with a
# 301 to "/admin/", Next.js 308s it back to "/admin", and the browser loops.
location /admin {
  limit_req zone=admin burst=300 nodelay;
  include /etc/nginx/conf.d/proxy.inc;
  proxy_pass http://doublek_app;
}

location / {
  limit_req zone=general burst=150 nodelay;
  include /etc/nginx/conf.d/proxy.inc;
  proxy_pass http://doublek_app;
}
