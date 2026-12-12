module Noticing exposing (view)

import Html exposing (Html, h2, li, p, section, text, ul)
import Html.Attributes exposing (attribute, class)
import World


view : World.Insights -> Html msg
view report =
    section [ class "insight-page", attribute "data-testid" "insights-view" ]
        [ h2 [] [ text "Noticing" ]
        , p [ class "insight-lede" ] [ text "Soft guesses from the check-ins on this device. Not a grade, and nothing is sent away." ]
        , p
            [ class "insight-quiet"
            , attribute "data-testid"
                (if report.status == "not-enough" then
                    "insights-empty"

                 else
                    "insights-status"
                )
            ]
            [ text report.message ]
        , if List.isEmpty report.items then
            text ""

          else
            ul [ class "insight-list" ] (List.map (\item -> li [] [ text item.text ]) report.items)
        ]
