@echo off
cd /d "%~dp0"
docker compose logs --no-color --tail 150 app > server-logs.txt 2>&1
