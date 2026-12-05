//go:build !windows

package load

import (
	"bufio"
	"fmt"
	"os"
	"strconv"
	"strings"
)

// ReadProc returns the resident memory and the file descriptor count of a
// process, from /proc.
func ReadProc(pid int) (ProcStats, error) {
	file, err := os.Open(fmt.Sprintf("/proc/%d/status", pid))
	if err != nil {
		return ProcStats{}, err
	}
	defer file.Close()
	var stats ProcStats
	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		name, value, _ := strings.Cut(scanner.Text(), ":")
		kib, _ := strconv.ParseUint(strings.TrimSuffix(strings.TrimSpace(value), " kB"), 10, 64)
		switch name {
		case "VmRSS":
			stats.RSS = kib << 10
		case "VmHWM":
			stats.PeakRSS = kib << 10
		}
	}
	if entries, err := os.ReadDir(fmt.Sprintf("/proc/%d/fd", pid)); err == nil {
		stats.Handles = len(entries)
	}
	return stats, nil
}
