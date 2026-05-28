docker run --rm --network host --entrypoint /bin/sh minio/mc -c "
mc alias set local http://localhost:9000 admin_storage StoragePassword2025! &&
mc anonymous set download local/expedientes
"
