[app_servers]
trackasap-app-01 ansible_host=${app_public_ip} private_ip=${app_private_ip} ansible_user=${admin_user}

[monitoring_servers]
trackasap-mon-01 ansible_host=${monitor_public_ip} private_ip=${monitor_private_ip} ansible_user=${admin_user}

[trackasap:children]
app_servers
monitoring_servers

[all:vars]
ansible_ssh_private_key_file=${private_key_path}
ansible_python_interpreter=/usr/bin/python3
