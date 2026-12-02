package service

import (
	"context"
	"fmt"
	"io"
	"net"
	"net/http"
	"path/filepath"
	"strings"
	"time"

	"portfolio/backend/internal/config"

	"github.com/aws/aws-sdk-go-v2/aws"
	awsconfig "github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/credentials"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/google/uuid"
)

type R2StorageService struct {
	client     *s3.Client
	bucketName string
	publicURL  string
}

func NewR2StorageService(cfg config.R2Config) (*R2StorageService, error) {
	publicURL := strings.TrimRight(strings.TrimSpace(cfg.PublicURL), "/")
	bucketName := strings.TrimSpace(cfg.BucketName)

	if cfg.AccountID == "" || cfg.AccessKeyID == "" || cfg.SecretAccessKey == "" || bucketName == "" || publicURL == "" {
		return &R2StorageService{
			bucketName: bucketName,
			publicURL:  publicURL,
		}, nil
	}

	r2Resolver := aws.EndpointResolverWithOptionsFunc(func(service, region string, options ...interface{}) (aws.Endpoint, error) {
		return aws.Endpoint{
			URL: fmt.Sprintf("https://%s.r2.cloudflarestorage.com", cfg.AccountID),
		}, nil
	})

	dialer := &net.Dialer{
		Timeout:   5 * time.Second,
		KeepAlive: 30 * time.Second,
	}
	r2HTTPClient := &http.Client{
		Timeout: 45 * time.Second,
		Transport: &http.Transport{
			Proxy: http.ProxyFromEnvironment,
			DialContext: func(ctx context.Context, _ string, addr string) (net.Conn, error) {
				// Force IPv4 to avoid Docker bridge stalls on unreachable R2 IPv6 addresses
				return dialer.DialContext(ctx, "tcp4", addr)
			},
			TLSHandshakeTimeout:   5 * time.Second,
			ResponseHeaderTimeout: 30 * time.Second,
			IdleConnTimeout:       60 * time.Second,
		},
	}

	awsCfg, err := awsconfig.LoadDefaultConfig(context.TODO(),
		awsconfig.WithHTTPClient(r2HTTPClient),
		awsconfig.WithEndpointResolverWithOptions(r2Resolver),
		awsconfig.WithCredentialsProvider(credentials.NewStaticCredentialsProvider(cfg.AccessKeyID, cfg.SecretAccessKey, "")),
		awsconfig.WithRegion("auto"),
		awsconfig.WithRequestChecksumCalculation(aws.RequestChecksumCalculationWhenRequired),
		awsconfig.WithResponseChecksumValidation(aws.ResponseChecksumValidationWhenRequired),
	)
	if err != nil {
		return nil, fmt.Errorf("failed to load R2 AWS config: %w", err)
	}

	client := s3.NewFromConfig(awsCfg, func(o *s3.Options) {
		o.UsePathStyle = true
	})

	return &R2StorageService{
		client:     client,
		bucketName: bucketName,
		publicURL:  publicURL,
	}, nil
}

func (s *R2StorageService) IsConfigured() bool {
	return s != nil && s.client != nil
}

var allowedUploadFolders = map[string]bool{
	"projects":     true,
	"blog":         true,
	"certificates": true,
	"profile":      true,
	"resume":       true,
	"skills":       true,
	"experiences":  true,
	"socials":      true,
	"general":      true,
}

func sanitizeUploadFolder(folder string) string {
	clean := strings.ToLower(strings.TrimSpace(folder))
	if allowedUploadFolders[clean] {
		return clean
	}
	return "general"
}

func (s *R2StorageService) UploadFile(ctx context.Context, fileReader io.Reader, folder string, originalFilename string, mimeType string) (key string, fileURL string, err error) {
	safeFolder := sanitizeUploadFolder(folder)
	ext := strings.ToLower(filepath.Ext(originalFilename))
	uniqueKey := fmt.Sprintf("%s/%s/%s%s", safeFolder, time.Now().Format("2006/01"), uuid.New().String(), ext)

	if s.client == nil {
		// Mock upload URL for dev mode if R2 creds are not yet set
		return uniqueKey, fmt.Sprintf("/uploads/%s", uniqueKey), nil
	}

	_, err = s.client.PutObject(ctx, &s3.PutObjectInput{
		Bucket:             aws.String(s.bucketName),
		Key:                aws.String(uniqueKey),
		Body:               fileReader,
		ContentType:        aws.String(mimeType),
		ContentDisposition: aws.String("inline"),
		CacheControl:       aws.String("public, max-age=31536000, immutable"),
	})
	if err != nil {
		return "", "", fmt.Errorf("failed to upload object to Cloudflare R2: %w", err)
	}

	fullURL := fmt.Sprintf("%s/%s", s.publicURL, uniqueKey)
	return uniqueKey, fullURL, nil
}

func (s *R2StorageService) DeleteFile(ctx context.Context, key string) error {
	if s.client == nil {
		return nil
	}

	_, err := s.client.DeleteObject(ctx, &s3.DeleteObjectInput{
		Bucket: aws.String(s.bucketName),
		Key:    aws.String(key),
	})
	if err != nil {
		return fmt.Errorf("failed to delete object from Cloudflare R2: %w", err)
	}
	return nil
}
