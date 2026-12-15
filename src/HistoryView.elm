module HistoryView exposing (Msg(..), effect, view)

import Flowers.Button as Button
import Html exposing (Html, div, input, label, p, span, text)
import Html.Attributes exposing (accept, attribute, class, for, hidden, id, type_)
import Html.Events exposing (onClick)
import Intent
import Json.Encode as Encode
import World


type Msg
    = Export


effect : Msg -> Encode.Value
effect Export =
    Intent.tag "export" []


view : List World.HistoryItem -> String -> Html Msg
view items note =
    div [ class "page", attribute "data-testid" "history" ]
        [ div [ class "row" ]
            [ Button.view Button.Plain [ onClick Export ] [ text "Export backup" ]
            , label [ class "btn", for "import-backup" ] [ text "Import backup" ]
            , input
                [ type_ "file"
                , id "import-backup"
                , accept "application/json,.json"
                , hidden True
                , attribute "aria-label" "Import backup file"
                , attribute "data-testid" "import-input"
                ]
                []
            ]
        , if note == "" then
            text ""

          else
            p [ class "notice-inline", attribute "role" "status" ] [ text note ]
        , if List.isEmpty items then
            p [ class "quiet" ] [ text "No past check-ins yet. Evening notes will gather here." ]

          else
            div [ class "stack" ] (List.map item items)
        ]


item : World.HistoryItem -> Html msg
item day =
    div [ class "history-item", attribute "data-testid" "history-item" ]
        [ p [ class "strong" ] [ text (day.emoji ++ " " ++ day.name) ]
        , p [ class "quiet" ] [ text day.dateLabel ]
        , div [ class "chips" ]
            [ chip "Energy" day.energy
            , chip "Mood" day.mood
            , chip "Cognitive" day.cognitive
            , chip "Social" day.social
            , chip "Anxiety" day.anxiety
            ]
        ]


chip : String -> Float -> Html msg
chip label value =
    span [ class "chip" ] [ text (label ++ " " ++ score value) ]


score : Float -> String
score value =
    let
        raw =
            String.fromFloat value
    in
    if String.endsWith ".0" raw then
        String.dropRight 2 raw

    else
        raw
