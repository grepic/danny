#!/usr/bin/env bash
# Stop local Next.js production servers started from this repository.
pkill -f 'next-server' && echo "stopped next-server processes" || echo "no servers running"
