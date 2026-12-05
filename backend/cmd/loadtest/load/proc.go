package load

import (
	"bytes"
	"context"
	"fmt"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sync"
	"time"
)

// ProcStats is what the system says about a process.
type ProcStats struct {
	// RSS is the memory the process holds now, in bytes.
	RSS uint64
	// PeakRSS is the most it held, in bytes. Zero where the system does not say.
	PeakRSS uint64
	// Handles is the number of open handles or file descriptors, which grows with
	// every connection.
	Handles int
}

// Server is a server process started by the load test.
type Server struct {
	// URL is where it listens.
	URL string
	// PID is its process id.
	PID int
	// DBPath is its database file.
	DBPath string

	cmd  *exec.Cmd
	logs *syncBuffer
	done chan struct{}
}

// ServerOptions say how to start a server.
type ServerOptions struct {
	// Binary is the built server.
	Binary string
	// QuestionsDir is the folder of the question pools.
	QuestionsDir string
	// DataDir holds the database. It is made if missing.
	DataDir  string
	Password string
}

// BuildServer builds the server in backendDir into a file in dir and returns its
// path.
func BuildServer(ctx context.Context, backendDir, dir string) (string, error) {
	binary := filepath.Join(dir, "boothbait-server")
	if runtime.GOOS == "windows" {
		binary += ".exe"
	}
	build := exec.CommandContext(ctx, "go", "build", "-o", binary, "./cmd/server")
	build.Dir = backendDir
	if out, err := build.CombinedOutput(); err != nil {
		return "", fmt.Errorf("building the server: %v\n%s", err, out)
	}
	return binary, nil
}

// StartServer starts the server on a free local port and waits until it answers.
func StartServer(ctx context.Context, opts ServerOptions) (*Server, error) {
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return nil, err
	}
	addr := listener.Addr().String()
	_ = listener.Close()
	if err := os.MkdirAll(opts.DataDir, 0o755); err != nil {
		return nil, err
	}
	s := &Server{URL: "http://" + addr, DBPath: filepath.Join(opts.DataDir, "boothbait.db"), logs: &syncBuffer{}, done: make(chan struct{})}
	s.cmd = exec.Command(opts.Binary)
	s.cmd.Env = append(os.Environ(),
		"ADDR="+addr,
		"PUBLIC_URL="+s.URL,
		"ADMIN_PASSWORD="+opts.Password,
		"QR_SECRET=a load test secret of some length",
		"DB_PATH="+s.DBPath,
		"QUESTIONS_DIR="+opts.QuestionsDir,
	)
	s.cmd.Stdout, s.cmd.Stderr = s.logs, s.logs
	if err := s.cmd.Start(); err != nil {
		return nil, err
	}
	s.PID = s.cmd.Process.Pid
	go func() {
		_ = s.cmd.Wait()
		close(s.done)
	}()
	for deadline := time.Now().Add(20 * time.Second); time.Now().Before(deadline); time.Sleep(100 * time.Millisecond) {
		if ctx.Err() != nil {
			s.Stop()
			return nil, ctx.Err()
		}
		select {
		case <-s.done:
			return nil, fmt.Errorf("the server stopped at startup:\n%s", s.logs.String())
		default:
		}
		if response, err := http.Get(s.URL + "/health"); err == nil {
			_ = response.Body.Close()
			return s, nil
		}
	}
	s.Stop()
	return nil, fmt.Errorf("the server did not answer in time:\n%s", s.logs.String())
}

// Logs returns what the server printed.
func (s *Server) Logs() string { return s.logs.String() }

// Stats reads the process's memory and handles.
func (s *Server) Stats() (ProcStats, error) { return ReadProc(s.PID) }

// Stop ends the process, and waits for it.
func (s *Server) Stop() {
	if s.cmd.Process != nil {
		_ = s.cmd.Process.Kill()
	}
	<-s.done
}

type syncBuffer struct {
	mu  sync.Mutex
	buf bytes.Buffer
}

func (b *syncBuffer) Write(p []byte) (int, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.buf.Len() > 1<<20 {
		return len(p), nil
	}
	return b.buf.Write(p)
}

func (b *syncBuffer) String() string {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.buf.String()
}
