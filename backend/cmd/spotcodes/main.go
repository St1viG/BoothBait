// Command spotcodes prints the links to put into printed QR codes of POIs, for a
// server that runs with STATIC_QR. It reads PUBLIC_URL and QR_SECRET, which must
// be the server's, and takes the ids of the POIs as arguments:
//
//	go run ./cmd/spotcodes clion-lab rust-corner
//
// The booth's link is in the admin panel.
package main

import (
	"errors"
	"fmt"
	"io"
	"log"
	"os"

	"BoothBait/internal/api"
	"BoothBait/internal/model"
	"BoothBait/internal/qr"
)

func main() {
	log.SetFlags(0)
	if err := run(os.Args[1:], os.Getenv, os.Stdout); err != nil {
		log.Fatal(err)
	}
}

func run(ids []string, getenv func(string) string, out io.Writer) error {
	if getenv("PUBLIC_URL") == "" || getenv("QR_SECRET") == "" {
		return errors.New("set PUBLIC_URL and QR_SECRET to the server's")
	}
	if len(ids) == 0 {
		return errors.New("name the POIs: spotcodes <poi id>...")
	}
	config, err := api.LoadConfig(getenv)
	if err != nil {
		return err
	}
	codes := qr.NewCodes(qr.Key(config.QRSecret), config.PublicURL, nil, nil)
	for _, id := range ids {
		if _, err := fmt.Fprintf(out, "%s\t%s\n", id, codes.FixedSpotURL(model.POIID(id))); err != nil {
			return err
		}
	}
	return nil
}
