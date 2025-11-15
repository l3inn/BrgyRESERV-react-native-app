#!/bin/bash

echo "Starting BrgyRESRV Backend Servers..."
echo

echo "Starting Main API Server on port 3003..."
gnome-terminal -- bash -c "node server.js; exec bash" &

sleep 3

echo "Starting Mobile API Server on port 3004..."
gnome-terminal -- bash -c "node mobile-api.js; exec bash" &

echo
echo "Both servers are starting up..."
echo "Main API: http://localhost:3003"
echo "Mobile API: http://localhost:3004"
echo
echo "Servers started in separate terminals"
