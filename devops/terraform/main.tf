# Lookup latest Ubuntu 22.04 LTS AMI published by Canonical
data "aws_ami" "ubuntu" {
  most_recent = true
  owners      = ["099720109477"]

  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd/ubuntu-jammy-22.04-amd64-server-*"]
  }

  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }
}

resource "aws_key_pair" "deployer" {
  key_name   = "${var.project_name}-aws-key"
  public_key = file(pathexpand(var.public_key_path))
}

# Security Group for Optional Dedicated Monitoring EC2
resource "aws_security_group" "monitor" {
  count       = var.enable_monitor_vm ? 1 : 0
  name        = "${var.project_name}-sg-monitor"
  description = "TrackAsap monitoring server: SSH and Nagios HTTP from admin IP only"

  ingress {
    description = "SSH from admin IP"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = [var.admin_cidr]
  }

  ingress {
    description = "Nagios UI via Nginx HTTP from admin IP"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = [var.admin_cidr]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name    = "${var.project_name}-sg-monitor"
    Project = var.project_name
  }
}

# Security Group for Primary 1 GB App EC2 (hosts App + Nginx + Nagios in 1-VM mode)
resource "aws_security_group" "app" {
  name        = "${var.project_name}-sg-app"
  description = "TrackAsap EC2: SSH from admin IP, HTTP/HTTPS public, internal NRPE in 2-VM mode"

  ingress {
    description = "SSH from admin IP"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = [var.admin_cidr]
  }

  ingress {
    description = "HTTP (Nginx Reverse Proxy, Status UI & Nagios /nagios4/)"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "HTTPS (Let's Encrypt TLS)"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  dynamic "ingress" {
    for_each = var.enable_monitor_vm ? [1] : []
    content {
      description     = "NRPE from monitoring security group"
      from_port       = 5666
      to_port         = 5666
      protocol        = "tcp"
      security_groups = [aws_security_group.monitor[0].id]
    }
  }

  dynamic "ingress" {
    for_each = var.enable_monitor_vm ? [1] : []
    content {
      description     = "ICMP ping from monitoring security group"
      from_port       = -1
      to_port         = -1
      protocol        = "icmp"
      security_groups = [aws_security_group.monitor[0].id]
    }
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name    = "${var.project_name}-sg-app"
    Project = var.project_name
  }
}

# Primary AWS Free Tier 1 GB EC2 Instance (Ubuntu 22.04)
resource "aws_instance" "app" {
  ami                    = data.aws_ami.ubuntu.id
  instance_type          = var.instance_type
  key_name               = aws_key_pair.deployer.key_name
  vpc_security_group_ids = [aws_security_group.app.id]

  root_block_device {
    volume_size = 20
    volume_type = "gp3"
  }

  tags = {
    Name    = "${var.project_name}-app-01"
    Role    = "app"
    Project = var.project_name
  }
}

# Optional Second EC2 Instance for Separate Monitoring
resource "aws_instance" "monitor" {
  count                  = var.enable_monitor_vm ? 1 : 0
  ami                    = data.aws_ami.ubuntu.id
  instance_type          = var.instance_type
  key_name               = aws_key_pair.deployer.key_name
  vpc_security_group_ids = [aws_security_group.monitor[0].id]

  root_block_device {
    volume_size = 20
    volume_type = "gp3"
  }

  tags = {
    Name    = "${var.project_name}-mon-01"
    Role    = "monitoring"
    Project = var.project_name
  }
}

# Auto-generate Ansible inventory for 1-VM or 2-VM AWS setup
resource "local_file" "ansible_inventory" {
  filename        = "${path.module}/../ansible/inventory/hosts.generated.ini"
  file_permission = "0644"
  content = templatefile("${path.module}/inventory.tpl", {
    admin_user         = "ubuntu"
    private_key_path   = replace(var.public_key_path, ".pub", "")
    app_public_ip      = aws_instance.app.public_ip
    app_private_ip     = aws_instance.app.private_ip
    monitor_public_ip  = var.enable_monitor_vm ? aws_instance.monitor[0].public_ip : aws_instance.app.public_ip
    monitor_private_ip = var.enable_monitor_vm ? aws_instance.monitor[0].private_ip : aws_instance.app.private_ip
  })
}
