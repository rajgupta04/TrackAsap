variable "aws_region" {
  description = "AWS region (ap-south-1 = Mumbai)"
  type        = string
  default     = "ap-south-1"
}

variable "project_name" {
  description = "Prefix for AWS resource names and tags"
  type        = string
  default     = "trackasap"
}

variable "instance_type" {
  description = "EC2 instance type (t3.micro = 2 vCPU, 1 GiB RAM, AWS Free Tier eligible)"
  type        = string
  default     = "t3.micro"
}

variable "admin_cidr" {
  description = "Your public IP in CIDR form for SSH/Nagios access (e.g., 203.0.113.10/32)"
  type        = string
}

variable "public_key_path" {
  description = "Path to your local SSH public key uploaded to EC2"
  type        = string
  default     = "~/.ssh/trackasap_aws.pub"
}

variable "enable_monitor_vm" {
  description = "false = single 1 GB Free Tier EC2 (App + Nginx + Nagios), true = separate Monitoring EC2"
  type        = bool
  default     = false
}
