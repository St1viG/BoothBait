package load

import (
	"context"
	"fmt"
	"sync"

	"BoothBait/internal/model"
)

// ProbeResult is how a burst of correct requests from one address fared against
// the limits on failed attempts.
type ProbeResult struct {
	Sent, Succeeded, Refused, Failed int
}

// burst runs do n times at the same moment and sorts the outcomes.
func burst(n int, do func(i int) error) ProbeResult {
	var result ProbeResult
	var mu sync.Mutex
	var wg sync.WaitGroup
	start := make(chan struct{})
	for i := range n {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-start
			err := do(i)
			mu.Lock()
			defer mu.Unlock()
			result.Sent++
			switch {
			case err == nil:
				result.Succeeded++
			case IsCode(err, model.ErrTooManyRequests):
				result.Refused++
			default:
				result.Failed++
			}
		}()
	}
	close(start)
	wg.Wait()
	return result
}

// ProbeLimits sends n correct logins at once, and n correct tablet pairings at
// once, from this one address, as when a venue's staff and tablets all start
// together behind one Wi-Fi. None of them is a wrong guess, so none should be
// refused. The POIs it makes for the pairings are deleted again.
func (a *Admin) ProbeLimits(ctx context.Context, n int) (logins, pairings ProbeResult, err error) {
	logins = burst(n, func(int) error {
		_, err := a.Client.Login(ctx, a.password)
		return err
	})

	boss := model.BossID("clion")
	codes := make([]string, n)
	for i := range n {
		id := fmt.Sprintf("probe-%02d", i)
		request := model.POIRequest{Name: "Probe " + id, Kind: model.POISpot, BossID: &boss, Capturable: true, MapX: 0.5, MapY: 0.5}
		if err = a.Do(ctx, "PUT /api/admin/pois/{id}", "/api/admin/pois/"+id, a.Token, request, nil); err != nil {
			return logins, pairings, err
		}
		var code model.PairingCodeResponse
		if err = a.Do(ctx, "POST /api/admin/pois/{id}/pairing-code", "/api/admin/pois/"+id+"/pairing-code", a.Token, nil, &code); err != nil {
			return logins, pairings, err
		}
		codes[i] = code.PairingCode
	}
	pairings = burst(n, func(i int) error {
		var paired model.PairResponse
		return a.Do(ctx, "POST /api/tablet/pair", "/api/tablet/pair", "", model.PairRequest{PairingCode: codes[i]}, &paired)
	})
	for i := range n {
		id := fmt.Sprintf("probe-%02d", i)
		_ = a.Do(ctx, "DELETE /api/admin/pois/{id}", "/api/admin/pois/"+id, a.Token, nil, nil)
	}
	return logins, pairings, nil
}
