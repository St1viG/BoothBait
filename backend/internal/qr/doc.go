// Package qr is what the QR codes and the POI tablets need (roadmap task BE9).
//
// Codes signs the codes the tablets show, which rotate, and the booth's, which
// is fixed so that it can be printed. The server can fix the others too. It is how game.Rounds and player.Service
// read a scanned code.
//
// Tablets pairs a tablet with a POI and knows it by its token: the server's
// api.Tablets. Views builds what a tablet shows: the server's api.TabletViews.
// Codes.Rotate tells the WebSocket hub when the codes change.
package qr
