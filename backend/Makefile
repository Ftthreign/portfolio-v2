.PHONY: run dev build test vet tidy clean help

all: help

run dev:
	go run ./cmd/server/main.go

build:
	CGO_ENABLED=0 go build -ldflags="-w -s" -o server ./cmd/server/main.go

test:
	go test -v ./...

vet:
	go vet ./...

tidy:
	go mod tidy

clean:
	@rm -f server server.exe test_server.exe 2>/dev/null || del /f /q server server.exe test_server.exe 2>nul || true

help:
	@echo "Perintah yang tersedia di backend/:"
	@echo "  make run   - Menjalankan backend server secara lokal"
	@echo "  make build - Mengkompilasi production binary (server)"
	@echo "  make test  - Menjalankan testing"
	@echo "  make vet   - Menjalankan static code analysis"
	@echo "  make tidy  - Merapikan dependensi go.mod/go.sum"
	@echo "  make clean - Menghapus file binary kompilasi"
