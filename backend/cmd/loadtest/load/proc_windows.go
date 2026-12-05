package load

import (
	"fmt"
	"syscall"
	"unsafe"
)

var (
	psapi                = syscall.NewLazyDLL("psapi.dll")
	kernel32             = syscall.NewLazyDLL("kernel32.dll")
	getProcessMemoryInfo = psapi.NewProc("GetProcessMemoryInfo")
	getProcessHandleCnt  = kernel32.NewProc("GetProcessHandleCount")
)

// processMemoryCounters is PROCESS_MEMORY_COUNTERS.
type processMemoryCounters struct {
	cb                         uint32
	pageFaultCount             uint32
	peakWorkingSetSize         uintptr
	workingSetSize             uintptr
	quotaPeakPagedPoolUsage    uintptr
	quotaPagedPoolUsage        uintptr
	quotaPeakNonPagedPoolUsage uintptr
	quotaNonPagedPoolUsage     uintptr
	pagefileUsage              uintptr
	peakPagefileUsage          uintptr
}

// ReadProc returns the working set and the handle count of a process.
func ReadProc(pid int) (ProcStats, error) {
	const queryAndRead = 0x0400 | 0x0010 // PROCESS_QUERY_INFORMATION | PROCESS_VM_READ
	handle, err := syscall.OpenProcess(queryAndRead, false, uint32(pid))
	if err != nil {
		return ProcStats{}, err
	}
	defer syscall.CloseHandle(handle)
	var counters processMemoryCounters
	counters.cb = uint32(unsafe.Sizeof(counters))
	if r, _, callErr := getProcessMemoryInfo.Call(uintptr(handle), uintptr(unsafe.Pointer(&counters)), uintptr(counters.cb)); r == 0 {
		return ProcStats{}, fmt.Errorf("GetProcessMemoryInfo: %w", callErr)
	}
	stats := ProcStats{RSS: uint64(counters.workingSetSize), PeakRSS: uint64(counters.peakWorkingSetSize)}
	var handles uint32
	if r, _, _ := getProcessHandleCnt.Call(uintptr(handle), uintptr(unsafe.Pointer(&handles))); r != 0 {
		stats.Handles = int(handles)
	}
	return stats, nil
}
