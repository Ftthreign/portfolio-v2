package seeds

import "embed"

//go:embed *.sql
var SeedFS embed.FS
