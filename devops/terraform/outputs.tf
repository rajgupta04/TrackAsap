output "app_public_ip" {
  description = "Public IP of TrackAsap EC2 instance"
  value       = aws_instance.app.public_ip
}

output "monitor_public_ip" {
  description = "Public IP of Nagios monitoring host"
  value       = var.enable_monitor_vm ? aws_instance.monitor[0].public_ip : aws_instance.app.public_ip
}

output "live_urls" {
  value = {
    api_health  = "http://${aws_instance.app.public_ip}/api/health/deep"
    status_page = "http://${aws_instance.app.public_ip}/"
    nagios_ui   = "http://${var.enable_monitor_vm ? aws_instance.monitor[0].public_ip : aws_instance.app.public_ip}/nagios4/"
    ssh_app     = "ssh -i ${replace(var.public_key_path, ".pub", "")} ubuntu@${aws_instance.app.public_ip}"
  }
}
