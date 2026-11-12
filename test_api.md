
$body = @{
    email = "mentor@example.com"
    password = "SecurePassword123"
    display_name = "Vishal Kumar"
    role = "mentor"
} | ConvertTo-Json

Invoke-RestMethod `
    -Uri "http://127.0.0.1:8000/api/auth/register" `
    -Method POST `
    -ContentType "application/json" `
    -Body $body


$body = @{
    email = "student@example.com"
    password = "SecurePassword123"
    display_name = "John Smith"
    role = "student"
} | ConvertTo-Json

Invoke-RestMethod `
    -Uri "http://127.0.0.1:8000/api/auth/register" `
    -Method POST `
    -ContentType "application/json" `
    -Body $body

$body = @{
    email = "student@example.com"
    password = "SecurePassword123"
} | ConvertTo-Json

$response = Invoke-RestMethod `
    -Uri "http://127.0.0.1:8000/api/auth/login" `
    -Method POST `
    -ContentType "application/json" `
    -Body $body

$response