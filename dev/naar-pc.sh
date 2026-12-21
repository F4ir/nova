#!/bin/bash
# wacht tot de pc aan is en zet NovaApp.exe neer (max 24 uur)
for i in $(seq 1 288); do
  if timeout 5 ssh -o ConnectTimeout=4 -o BatchMode=yes f4ir@192.168.2.10 "if not exist C:\\Users\\F4ir\\Documents\\nova mkdir C:\\Users\\F4ir\\Documents\\nova" 2>/dev/null; then
    scp -q /home/robin/NexusServer/projecten/bouwdoos/build/NovaApp.exe "f4ir@192.168.2.10:C:/Users/F4ir/Documents/nova/NovaApp.exe" && echo "gelukt $(date)" && exit 0
  fi
  sleep 300
done
echo "pc niet gezien"
